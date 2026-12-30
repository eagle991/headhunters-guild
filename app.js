'use strict';
function rfResidualParts(node,parts,attr=null){if(window.RFLocale?.bindFormat)return window.RFLocale.bindFormat(node,'uiParts',parts,attr);const value=parts.map(x=>String(x[1]??'')).join('');if(attr)node.setAttribute(attr,value);else node.textContent=value;return node}
const $=id=>document.getElementById(id);
const config=window.RF_CONFIG;
const SESSION_KEY='rfnext.v2.session', NICK_KEY='rfnext.v2.nickname', GUEST_KEY='rfnext.v2.guest', DASH_TAB_KEY='rfnext.v2.dashboardTab';
const errors={GUEST_DISABLED:'Гостевой вход отключён. Войдите в свой аккаунт.',SITE_CLOSED:'Сайт временно доступен только администратору. Ваш аккаунт и данные сохранены.',REGISTRATION_CLOSED:'Регистрация новых аккаунтов временно выключена.',SITE_ACCESS_CHANGED:'Режим уже изменился. Обновите настройки и повторите.',INVALID:'Проверьте введённые данные.',AUTH:'Неверный позывной или пароль.',RECOVERY:'Неверный позывной или секретная фраза.',TAKEN:'Этот позывной уже занят.',RATE:'Слишком много попыток. Попробуйте позже.',SERVER_BUSY:'Сервер занят. Повторите обновление через минуту.',EXPIRED:'Сессия истекла. Войдите снова.',NOT_READY:'Сервер ещё не подключён.',SERVER:'Сервис временно недоступен. Повторите позже.',NETWORK:'Нет связи с сервером. Проверьте подключение и повторите.',INVALID_SECRET:'Пароль должен содержать не менее 10 символов, секретная фраза — не менее 16.'};
let busy=false, current=null;
// Header avatar reuses the authenticated guild/profile snapshots; never fetches separately.
let rfHeaderAvatarState=null,rfHeaderAvatarEpoch=0;
function rfHeaderAvatarReset(){rfHeaderAvatarState=null;rfHeaderAvatarEpoch++;window.RFHeaderAvatarRender?.()}
function rfHeaderAvatarParams(){const x=rfHeaderAvatarState;return {withOwnAvatar:true,...(x?.who===current&&typeof x.revision==='string'?{avatarRevision:x.revision}:{})}}
function rfHeaderAvatarAccept(x,epoch=null){
 if(!current||current.role==='guest'||!current.userId||x?.userId!==current.userId||epoch!==null&&epoch!==rfHeaderAvatarEpoch)return;
 const revision=typeof x.avatarRevision==='string'?x.avatarRevision:typeof x.revision==='string'&&(/^[a-f0-9]{64}$/.test(x.revision)||x.revision==='none')?x.revision:null;
 if(x.unchanged===true){if(rfHeaderAvatarState?.who!==current||rfHeaderAvatarState.revision!==revision)return;return}
 if(!Object.prototype.hasOwnProperty.call(x,'avatar')||x.avatar!==null&&(!iconValid(x.avatar)||x.avatar.length>8192))return;
 rfHeaderAvatarEpoch++;
 if(rfHeaderAvatarState?.who===current&&rfHeaderAvatarState.avatar===x.avatar&&rfHeaderAvatarState.revision===revision)return;
 rfHeaderAvatarState={who:current,avatar:x.avatar,revision};window.RFHeaderAvatarRender?.()
}
window.RFHeaderAvatarSet=(x,epoch=null)=>rfHeaderAvatarAccept(x,epoch);
window.RFHeaderAvatarEpoch=()=>rfHeaderAvatarEpoch;
window.RFHeaderAvatarGet=()=>rfHeaderAvatarState?.who===current?rfHeaderAvatarState.avatar:null;

let siteAccessPublic={siteClosed:false,registrationEnabled:true,guestEnabled:true},siteAccessAdmin=null,siteAccessBusy=false,siteAccessHealthFlight=null;
const iconEdits=new Map();
// One confirmation for a snapshot of eligible visible rows, never for a hidden or protected row.
// Every operation still uses its existing server permission and record validation.
const rfBulkRunning=new Map(),rfBulkSelection=new Map();
function rfBulkButton(label,fn){const b=el('button',label,'compact');b.type='button';b.onclick=fn;return b}
function rfBulkMount(host,key,entries,options){
 if(!entries.length){rfBulkSelection.delete(key);return}const who=current,gid=myGuild()?.guildId,role=myGuild()?.role;
 const valid=()=>who===current&&(options.site?current?.role==='admin':myGuild()?.guildId===gid&&myGuild()?.role===role)&&options.allowed();
 const bar=el('div',undefined,'rf-bulk-toolbar'),count=(window.RFLocale?.trackText||((x)=>x))(el('span','Выбрано: 0','hint'));count.setAttribute('role','status');
 const ids=entries.map(e=>e.id??e.row??(e.payload?JSON.stringify(e.payload):e.name)),present=new Set(ids);
 let saved=rfBulkSelection.get(key);if(!saved||saved.who!==who||saved.gid!==gid||saved.role!==role){saved={who,gid,role,ids:new Set()};rfBulkSelection.set(key,saved)}
 for(const id of saved.ids)if(!present.has(id))saved.ids.delete(id);
 function sync(){checkboxes.forEach((box,i)=>{box.checked=saved.ids.has(ids[i])})}
 const checkboxes=entries.map(e=>{const box=el('input');box.type='checkbox';box.className='rf-bulk-check';if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(box,'uiParts',[['ui','Выбрать:'],['raw',' '+e.name]],'aria-label');else box.setAttribute('aria-label','Выбрать: '+e.name);(e.cell||e.node).prepend(box);return box});
 const selected=()=>entries.filter((_,i)=>saved.ids.has(ids[i]));
 const all=(window.RFLocale?.trackText||((x)=>x))(rfBulkButton('Выбрать всё',()=>{if(!valid()||rfBulkRunning.size)return;ids.forEach(id=>saved.ids.add(id));sync();paint()}));
 const none=(window.RFLocale?.trackText||((x)=>x))(rfBulkButton('Снять выбор',()=>{saved.ids.clear();sync();paint()}));
 const remove=(window.RFLocale?.trackText||((x)=>x))(rfBulkButton(options.label||'Удалить выбранное',async()=>{
  if(!valid()||rfBulkRunning.size)return;const list=selected();if(!list.length)return;
  const names=list.map(e=>'• '+e.name).join('\n');let reason='';
  if(options.reason){const answer=(await window.RFDialog.input(window.RFDialog.t('Причина для выбранных записей (2–500 символов):')));if(!answer||answer.trim().length<2||answer.trim().length>500)return;reason=answer.trim()}
  const text=window.RFDialog.t(options.label||'Удалить выбранное')+' ('+list.length+')?\n'+names+'\n\n'+window.RFDialog.t(options.warning);
  if(options.typed){const phrase='УДАЛИТЬ '+list.length;if((await window.RFDialog.input(text+window.RFDialog.t('\nДля подтверждения введите: ')+phrase))!==phrase)return}else if(!(await window.RFDialog.ask(text)))return;
  if(!valid()||rfBulkRunning.size)return;
  let completed=0,stopped=false,detail='';rfBulkRunning.set(key,true);for(const b of document.querySelectorAll('.rf-bulk-toolbar'))b.dispatchEvent(new Event('rf-bulk-finish'));paint();
  try{
   if(options.batch){completed=await options.batch(list,reason,valid,(n,why)=>{completed=n;if(why)detail=why;if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(count,'bulkProcessed',[n,list.length]);else count.textContent='Обработано: '+n+' из '+list.length});stopped=completed!==list.length}
   else for(const entry of list){if(!valid()||!await entry.run(reason)){stopped=true;break}completed++;if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(count,'bulkProcessed',[completed,list.length]);else count.textContent='Обработано: '+completed+' из '+list.length}
  }catch{stopped=true}
  finally{rfBulkRunning.delete(key);saved.ids.clear();if(valid()){const summary='Подтверждено: '+completed+' из '+list.length+(stopped?' • остановлено; обновите список и проверьте оставшиеся записи.':' • готово.')+(detail?' '+detail:'');options.report(summary,stopped)}for(const b of document.querySelectorAll('.rf-bulk-toolbar'))b.dispatchEvent(new Event('rf-bulk-finish'))}
 }));
 remove.classList.add('rf-bulk-danger');bar.append(all,none,remove,count);host.prepend(bar);
 function paint(){const locked=rfBulkRunning.size>0,n=selected().length;all.disabled=locked;none.disabled=locked||!n;remove.disabled=locked||!n;for(const cb of checkboxes)cb.disabled=locked;if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(count,locked?'bulkRunning':'bulkSelected',[n,entries.length]);else count.textContent=locked?'Выполняется массовая операция…':'Выбрано: '+n+' из '+entries.length}
 checkboxes.forEach((cb,i)=>cb.onchange=()=>{if(rfBulkRunning.size){sync();return}if(cb.checked)saved.ids.add(ids[i]);else saved.ids.delete(ids[i]);paint()});bar.addEventListener('rf-bulk-finish',()=>{sync();paint()});sync();paint();
}
async function rfCatalogBulkDelete(list,reason,valid,progress){
 if(catalogBusy||!valid())return 0;const who=current,id=catalogGuildId,target=catalogStatusTarget(),rev=++catalogRevision;
 let done=0,last=null;catalogBusy=true;
 try{for(const entry of list){if(!valid()||who!==current||id!==catalogGuildId||rev!==catalogRevision)break;const x=await api(entry.action,{...entry.payload,token:token(),guildId:id,compactReports:1});if(!valid()||who!==current||id!==catalogGuildId||rev!==catalogRevision)break;last=x;done++;progress(done)}}
 catch(e){if(who===current&&id===catalogGuildId&&rev===catalogRevision){const why=catalogMessages[e?.code]||failure(e);progress(done,why);catalogStatus(why,true,target);if(['NO_GUILD','FORBIDDEN'].includes(e?.code))catalogClear()}}
 finally{if(who===current&&id===catalogGuildId&&rev===catalogRevision){catalogBusy=false;if(last){renderCatalog(last);for(const entry of list.slice(0,done))entry.after?.()}else if(catalogDirty)loadCatalog(false)}}
 return done;
}
function rfCatalogBulkOptions(warning){return {allowed:()=>catalogData?.role==='leader'&&!!catalogGuildId,warning,typed:true,batch:rfCatalogBulkDelete,report:(s,e)=>catalogStatus(s,e,'catalogManagerState')};}

const iconValid=x=>typeof x==='string'&&x.length<=24576&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x);
// Fit uploaded icons to the square, removing transparent margins only.
const rfIconDisplayCache=new Map();let rfCatalogLookupCache=new WeakMap();
function rfCatalogIndex(list){
 if(!Array.isArray(list))return null;let index=rfCatalogLookupCache.get(list);
 if(!index||index.length!==list.length){const exact=new Map(),strings=new Map();for(const x of list){if(!exact.has(x.id))exact.set(x.id,x);const key=String(x.id);if(!strings.has(key))strings.set(key,x)}index={length:list.length,exact,strings};rfCatalogLookupCache.set(list,index)}
 return index;
}
function rfIconCrop(image){
 const w=image.naturalWidth,h=image.naturalHeight;if(!w||!h)return null;
 const sample=document.createElement('canvas'),sw=Math.min(w,128),sh=Math.min(h,128);sample.width=sw;sample.height=sh;
 const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,sw,sh);
 const a=ctx.getImageData(0,0,sw,sh).data;let left=sw,top=sh,right=-1,bottom=-1;
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(a[(y*sw+x)*4+3]>8){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)}
 if(right<left||bottom<top){const side=Math.min(w,h);return {x:(w-side)/2,y:(h-side)/2,w:side,h:side}}
 const bx=left*w/sw,by=top*h/sh,bw=(right-left+1)*w/sw,bh=(bottom-top+1)*h/sh;
 const side=Math.min(bw,bh);return {x:bx+(bw-side)/2,y:by+(bh-side)/2,w:side,h:side};
}
function rfSetIconSource(img,icon){
 if(!iconValid(icon)){img.removeAttribute('src');return}
 if(rfIconDisplayCache.has(icon)){img.src=rfIconDisplayCache.get(icon);return}
 img.addEventListener('load',()=>{
  if(img.getAttribute('src')!==icon)return;
  try{
   let display=rfIconDisplayCache.get(icon);
   if(!display){const crop=img.naturalWidth===img.naturalHeight?null:rfIconCrop(img);display=icon;
    if(crop&&(crop.x>0||crop.y>0||crop.w<img.naturalWidth||crop.h<img.naturalHeight)){
     const canvas=document.createElement('canvas');canvas.width=canvas.height=Math.min(128,Math.max(1,Math.round(crop.w)));
     const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,crop.x,crop.y,crop.w,crop.h,0,0,canvas.width,canvas.height);display=canvas.toDataURL('image/webp',.94);
    }
    if(rfIconDisplayCache.size>=512)rfIconDisplayCache.delete(rfIconDisplayCache.keys().next().value);rfIconDisplayCache.set(icon,display);
   }
   if(display!==icon)img.src=display;
  }catch{ /* Keep the original icon if local rendering is unavailable. */ }
 },{once:true});
 img.src=icon;
}
function iconTag(icon,className='catalog-icon'){if(!iconValid(icon))return null;const img=el('img',undefined,className);img.alt='';img.loading='lazy';rfSetIconSource(img,icon);return img}
function iconTitle(text,icon,cls){const title=el('strong',text,cls||'icon-title');const img=iconTag(icon);if(img){title.textContent='';title.append(img,el('span',text))}return title}
// Display-only icon lookup. A history snapshot may retain its own icon;
// otherwise use the exact entity ID in the current authenticated guild.
// Only validated colors; prefer the guild-selected color, preserve supplied snapshot colors.
function rfItemColorMatch(item){const id=item?.id||item?.itemId,g=typeof myGuild==='function'?myGuild():null;return id&&g&&catalogData?.guildId===g.guildId?rfCatalogIndex(catalogData.items)?.strings.get(String(id)):null}
function rfItemColorInfo(item,matched=rfItemColorMatch(item)){
 const pairs=[item,item?.reference,matched,matched?.reference];for(const d of pairs)if(typeof d?.colorHex==='string'&&/^#[0-9a-f]{6}$/i.test(d.colorHex))return {hex:d.colorHex,label:d.colorLabel||d.colorHex};
 return {hex:'',label:pairs.find(d=>typeof d?.colorLabel==='string'&&d.colorLabel)?.colorLabel||''};
}
function rfItemFrameHex(item,matched=rfItemColorMatch(item)){return rfItemColorInfo(item,matched).hex}
// Exact, validated configured/snapshot colour; dark shades keep the real foreground on a contrasting small backing.
function rfItemColorTone(node,hex){if(!/^#[0-9a-f]{6}$/i.test(hex||''))return node;node.classList.add('rf-item-color-text');node.style.setProperty('--rf-item-text-color',hex);const lum=h=>{const c=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*c[0]+.7152*c[1]+.0722*c[2]};const L=lum(hex),contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(contrast(L,lum('#223c58'))<4.5){node.style.setProperty('--rf-item-text-bg',contrast(L,lum('#050b12'))>=4.5?'#050b12':'#f7fbff');node.classList.add('rf-item-color-backed');node.title=hex}return node}
// Colour only tier and colour-label tokens, leaving name, slot, price, recipient and upgrade unchanged.
function rfItemColoredText(node,text,item,terms){const raw=String(text??''),info=rfItemColorInfo(item),tier=item?.tier||rfItemColorMatch(item)?.tier;const values=[...new Set((terms||[tier,info.label]).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim()))].sort((a,b)=>b.length-a.length);if(!info.hex||!values.length){node.textContent=raw;return node}const escaped=values.map(v=>v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));const re=new RegExp('(?<![\\p{L}\\p{N}])(?:'+escaped.join('|')+')(?![\\p{L}\\p{N}])','giu');let end=0;node.replaceChildren();for(const m of raw.matchAll(re)){node.append(document.createTextNode(raw.slice(end,m.index)),rfItemColorTone(el('span',m[0]),info.hex));end=m.index+m[0].length}node.append(document.createTextNode(raw.slice(end)));return node}
function rfItemLabelNode(tag,text,item,cls,terms){return rfItemColoredText(el(tag,undefined,cls),text,item,terms)}
function rfWishDemandCount(n){const known=Number.isInteger(n)&&n>=0;return el('span',known?String(n):'—','rf-wish-demand-number'+(known?(n>10?' rf-wish-demand-high':' rf-wish-demand-low'):''))}
function rfItemFrame(node,hex,outer=false){
 if(!node||!/^#[0-9a-f]{6}$/i.test(hex||''))return;
 node.className+=' '+(outer?'rf-item-color-frame-outer':'rf-item-color-frame');node.style.setProperty('--rf-item-frame-color',hex);
}
function rfEntityIcon(entity,kind='item',className='catalog-icon'){
 const guild=typeof myGuild==='function'?myGuild():null;
 const list=kind==='skill'?'skills':kind==='profession'?'professions':'items',id=entity?.id||entity?.itemId;
 const matched=id&&guild&&catalogData?.guildId===guild.guildId?rfCatalogIndex(catalogData[list])?.strings.get(String(id)):null;
 let node=iconTag(entity?.icon,className)||iconTag(matched?.icon,className);
 if(!node){node=el('span','◇',className+' rf-entity-icon-placeholder');node.setAttribute('role','img');(window.RFLocale?window.RFLocale.setAttr(node,'aria-label','Иконка не загружена'):node.setAttribute('aria-label','Иконка не загружена'))}
 // Gear and reward art already have a single outer frame, so never draw a second inner frame.
 if(kind==='item'&&!['rf-gear-item-icon','rf-portal-reward-icon'].includes(className))rfItemFrame(node,rfItemFrameHex(entity,matched));
 return node;
}
function rfEntityTitle(text,entity,kind='item',className='icon-title'){
 const title=el('strong',undefined,className+' rf-entity-title');title.append(rfEntityIcon(entity,kind),kind==='item'?rfItemLabelNode('span',text,entity):el('span',text));return title
}
const rfEntityPreviews=new WeakMap(),rfEntityPreviewNodes=new Set();
function rfBindEntityPreview(select,resolve,kind='item'){
 let entry=rfEntityPreviews.get(select);
 if(!entry){for(const node of rfEntityPreviewNodes)if(node.isConnected===false)rfEntityPreviewNodes.delete(node);const box=el('span',undefined,'rf-selected-icon-preview');box.hidden=true;select.after(box);entry={box,resolve,kind,scope:null};rfEntityPreviews.set(select,entry);rfEntityPreviewNodes.add(box);select.addEventListener('change',()=>rfPaintEntityPreview(select));}
 entry.resolve=resolve;entry.kind=kind;entry.scope={who:current,gid:myGuild()?.guildId};rfPaintEntityPreview(select)
}
function rfPaintEntityPreview(select){
 const entry=rfEntityPreviews.get(select);if(!entry)return;
 const x=entry.scope?.gid&&entry.scope?.who===current&&entry.scope?.gid===myGuild()?.guildId&&select.value?entry.resolve(select.value):null;
 entry.box.replaceChildren();entry.box.hidden=!x;if(x)entry.box.append(rfEntityIcon(x,entry.kind),entry.kind==='item'?rfItemLabelNode('span',rfItemShort(x),x):el('span',x.name||'Выбрано'))
}
function rfClearEntityPreviews(){for(const box of rfEntityPreviewNodes){if(box.isConnected===false){rfEntityPreviewNodes.delete(box);continue}box.replaceChildren();box.hidden=true}}

function iconPreview(prefix,icon){const img=$(prefix+'Preview');img.hidden=!iconValid(icon);rfSetIconSource(img,icon)}
function iconReset(prefix,icon,visible=true){window.RFImageEditor?.cancel(prefix);const value=iconValid(icon)?icon:null;iconEdits.set(prefix,{value,changed:false,busy:false,error:false,rev:(iconEdits.get(prefix)?.rev||0)+1});$(prefix+'Box').hidden=!visible;$(prefix+'File').value='';$(prefix+'Remove').disabled=!value;(window.RFLocale?window.RFLocale.setText($(prefix+'State'),value?'Текущая иконка. Можно заменить или удалить.':'Картинка необязательна.'):$(prefix+'State').textContent=value?'Текущая иконка. Можно заменить или удалить.':'Картинка необязательна.');iconPreview(prefix,value);if(window.RFImageEditor)iconReframeState(prefix)}
function iconPayload(prefix){const st=iconEdits.get(prefix);if(!st)return {};if(st.busy||st.error){(window.RFLocale?window.RFLocale.setText($(prefix+'State'),st.busy?'Дождитесь обработки файла.':'Выберите допустимую картинку или уберите её.'):$(prefix+'State').textContent=st.busy?'Дождитесь обработки файла.':'Выберите допустимую картинку или уберите её.');return null}return st.changed?{icon:st.value}:{}}
async function iconCompress(file){if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('IMAGE');const url=URL.createObjectURL(file);let image;try{image=new Image();image.src=url;await image.decode();if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>50000000)throw Error('IMAGE');const crop=rfIconCrop(image);if(!crop)throw Error('IMAGE');for(const size of [96,72,48]){const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const g=canvas.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(image,crop.x,crop.y,crop.w,crop.h,0,0,size,size);for(const q of [.9,.75,.5]){const data=canvas.toDataURL('image/webp',q);if(iconValid(data))return data}}throw Error('IMAGE')}finally{URL.revokeObjectURL(url)}}
function bindIconEditorLegacy(prefix){iconReset(prefix,null);$(prefix+'File').onchange=async()=>{const file=$(prefix+'File').files?.[0];if(!file)return;const st=iconEdits.get(prefix);const rev=++st.rev;st.busy=true;st.error=false;(window.RFLocale?window.RFLocale.setText($(prefix+'State'),'Обработка изображения…'):$(prefix+'State').textContent='Обработка изображения…');try{const icon=await iconCompress(file);if(iconEdits.get(prefix)!==st||st.rev!==rev)return;st.value=icon;st.changed=true;iconPreview(prefix,icon);$(prefix+'Remove').disabled=false;(window.RFLocale?window.RFLocale.setText($(prefix+'State'),'Иконка готова, сохраните запись.'):$(prefix+'State').textContent='Иконка готова, сохраните запись.')}catch{if(iconEdits.get(prefix)!==st||st.rev!==rev)return;st.error=true;$(prefix+'Remove').disabled=false;(window.RFLocale?window.RFLocale.setText($(prefix+'State'),'Не удалось обработать файл. Выберите PNG, JPEG или WebP до 12 МБ.'):$(prefix+'State').textContent='Не удалось обработать файл. Выберите PNG, JPEG или WebP до 12 МБ.')}finally{if(iconEdits.get(prefix)===st&&st.rev===rev)st.busy=false}};$(prefix+'Remove').onclick=()=>{const st=iconEdits.get(prefix);st.rev++;st.busy=false;st.error=false;st.changed=true;st.value=null;$(prefix+'File').value='';$(prefix+'Remove').disabled=true;(window.RFLocale?window.RFLocale.setText($(prefix+'State'),'Иконка будет удалена при сохранении.'):$(prefix+'State').textContent='Иконка будет удалена при сохранении.');iconPreview(prefix,null)}}
/* Decorative icons: shared editor; the underlying form still controls all persistence. */
function iconReframe(prefix){return document.getElementById(prefix+'Reframe')}
function iconReframeState(prefix){const b=iconReframe(prefix),st=iconEdits.get(prefix);if(b){b.disabled=!st?.value||!!st.busy;b.hidden=$(prefix+'Box').hidden}}
function bindIconEditor(prefix){
 if(!window.RFImageEditor){bindIconEditorLegacy(prefix);return}
 iconReset(prefix,null);const input=$(prefix+'File'),remove=$(prefix+'Remove'),state=$(prefix+'State');
 const editLabel=()=>({ru:'Настроить кадр',en:'Adjust crop',de:'Ausschnitt anpassen',fr:'Ajuster le cadrage'}[window.RFLocale?.language]||'Настроить кадр');const edit=el('button',editLabel(),'compact rf-image-reframe');edit.id=prefix+'Reframe';edit.type='button';remove.after(edit);iconReframeState(prefix);if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{edit.textContent=editLabel()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const text=(s)=>window.RFLocale?window.RFLocale.setText(state,s):state.textContent=s;
 async function choose(source,reframe=false){
  const membership=myGuild();if(!source||$(prefix+'Box').hidden||membership?.role!=='leader'||membership.status==='suspended')return;const st=iconEdits.get(prefix);if(!st||st.busy)return;const who=current,gid=membership.guildId,rev=++st.rev,priorError=st.error;
  st.busy=true;st.error=false;iconReframeState(prefix);text('Обработка изображения…');
  const valid=()=>iconEdits.get(prefix)===st&&st.rev===rev&&current===who&&myGuild()?.guildId===gid&&myGuild()?.role==='leader'&&myGuild()?.status!=='suspended'&&!$(prefix+'Box').hidden;
  try{const x=await window.RFImageEditor.openIcon(source,{owner:prefix,crop:reframe?st.crop:null,mode:reframe?st.mode:null,guard:valid});if(!valid())return;
   if(!x){st.error=priorError;text(st.changed?'Иконка готова, сохраните запись.':st.value?'Текущая иконка. Можно заменить или удалить.':'Картинка необязательна.');return}
   if(!iconValid(x.icon))throw Error('IMAGE');st.value=x.icon;st.master=x.source;st.crop=x.crop;st.mode=x.mode;st.changed=true;iconPreview(prefix,x.icon);remove.disabled=false;text('Иконка готова, сохраните запись.')
  }catch{if(valid()){st.error=priorError;remove.disabled=!st.value;text('Не удалось обработать файл. Выберите PNG, JPEG или WebP до 12 МБ.')}}
  finally{if(valid()){st.busy=false;input.value='';iconReframeState(prefix)}}
 }
 input.onchange=()=>{const f=input.files?.[0];if(f)choose(f,false)};
 edit.onclick=()=>{const st=iconEdits.get(prefix);if(st?.value)choose(st.master||st.value,true)};
 remove.onclick=()=>{const st=iconEdits.get(prefix);if(!st)return;window.RFImageEditor.cancel(prefix);st.rev++;st.busy=false;st.error=false;st.changed=true;st.value=null;st.master=null;st.crop=null;st.mode=null;input.value='';remove.disabled=true;text('Иконка будет удалена при сохранении.');iconPreview(prefix,null);iconReframeState(prefix)};
}
function showGuildIcon(icon){const img=$('portalGuildIcon');img.hidden=!iconValid(icon);rfSetIconSource(img,icon)}
function getStorage(store,key){try{return store.getItem(key)}catch{return null}}
function putStorage(store,key,value){try{store.setItem(key,value);return true}catch{return false}}
function delStorage(store,key){try{store.removeItem(key)}catch{}}
function endpoint(){return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(config.apiUrl)}
function message(text,error=false,where='message'){const m=$(where);if(window.RFLocale)window.RFLocale.setText(m,text);else m.textContent=text;m.classList.toggle('error',error)}
function setMode(mode){
 if(mode==='register'&&(siteAccessPublic.siteClosed||!siteAccessPublic.registrationEnabled))mode='login';
 window.RFEmailAuth?.mode(mode);
 for(const [id,m] of [['loginForm','login'],['registerForm','register'],['recoverForm','recover']]) $(id).hidden=m!==mode;
 $('loginTab').classList.toggle('active',mode==='login');$('loginTab').setAttribute('aria-selected',String(mode==='login'));
 $('registerTab').classList.toggle('active',mode==='register');$('registerTab').setAttribute('aria-selected',String(mode==='register'));
 (window.RFLocale?window.RFLocale.setText($('paneltitle'),mode==='login'?'Вход в систему':mode==='register'?'Создание аккаунта':'Восстановление пароля'):$('paneltitle').textContent=mode==='login'?'Вход в систему':mode==='register'?'Создание аккаунта':'Восстановление пароля');
 (window.RFLocale?window.RFLocale.setText($('panelsub'),mode==='login'?'Введите позывной и пароль для доступа к своему аккаунту.':mode==='register'?'Создайте игровой профиль. Сохраните секретную фразу.':'Введите секретную фразу, заданную при регистрации.'):$('panelsub').textContent=mode==='login'?'Введите позывной и пароль для доступа к своему аккаунту.':mode==='register'?'Создайте игровой профиль. Сохраните секретную фразу.':'Введите секретную фразу, заданную при регистрации.');
 message('');
}
function showAuth(){window.RFEmailAuth?.identity(null);$('ownLoginHandleHint').hidden=true;$('ownLoginHandleHint').textContent='';try{window.RFActionFeedback?.clear()}catch{}window.RFCharactersRender?.(null);rfHeaderAvatarReset();profileDataOwner=null;window.RFImageEditor?.cancel();window.RFDialog?.cancel();window.RFRecruitmentRender?.(null);window.RFLocale?.setAccount(null);rfBulkSelection.clear();taskGuildKey=null;taskGuildReady=false;activeDashboardTab=null;lootChoice='auctions';manageChoice='people';characterChoice='overview';guildData=null;clearHome();showGuildIcon(null);catalogClear();$('auctionsTab').hidden=true;(window.RFLocale?window.RFLocale.setText($('portalTitle'),'ГИЛЬДЕЙСКИЙ ПОРТАЛ'):$('portalTitle').textContent='ГИЛЬДЕЙСКИЙ ПОРТАЛ');(window.RFLocale?window.RFLocale.setText($('portalSubtitle'),'Твоя гильдия. Твой путь.'):$('portalSubtitle').textContent='Твоя гильдия. Твой путь.');clearProfileFiles();setManagementRole(null);clearAdmin();clearRaid();current=null;$('sessionLoading').hidden=true;$('dashboard').hidden=true;$('auth').hidden=false;setMode('login')}
const dashboardSections={home:['homeTab','homePanel'],character:['characterTab','characterPanel'],guild:['guildTab','guildPanel'],raids:['raidsTab','raidsPanel'],dkp:['dkpTab','dkpPanel'],items:['itemsTab','itemsPanel'],loot:['lootTab','lootPanel'],contacts:['contactsTab','contactsPanel'],community:['communityTab','communityPanel'],auctions:['auctionsTab','auctionsPanel'],dice:['diceTab','dicePanel'],awards:['awardsTab','awardsPanel'],manage:['manageTab','managePanel'],admin:['adminTab','adminPanel']};
const lootPages=new Set(['auctions','dice','awards']),guildTaskPages=new Set(['raids','dkp','items','loot','contacts',...lootPages]);
const managementSections={people:['managePeopleTab','managePeoplePane'],raids:['manageRaidsTab','manageRaidsPane'],catalog:['manageCatalogTab','manageCatalogPane'],loot:['manageLootTab','manageLootPane'],settings:['manageSettingsTab','manageSettingsPane']};
let managementRole=null,navRevision=0,activeDashboardTab=null,lootChoice='auctions',manageChoice='people',taskGuildKey=null,taskGuildReady=false;
const characterSections={overview:['characterOverviewTab','characterOverviewPane'],skills:['characterSkillsTab','characterSkillsPane']};
let characterChoice='overview';
function selectCharacterSection(key){
 const activeGuild=!!myGuild();const allowed=k=>activeGuild||k==='overview';
 if(!Object.hasOwn(characterSections,key)||!allowed(key))key='overview';characterChoice=key;
 for(const [k,[bid,pid]] of Object.entries(characterSections)){const ok=allowed(k),selected=ok&&k===key;$(bid).hidden=!ok;$(pid).hidden=!selected;$(bid).classList.toggle('active',selected);$(bid).setAttribute('aria-pressed',String(selected))}
 if(activeGuild&&activeDashboardTab==='character')loadCatalog(false);
}
for(const [key,[button]] of Object.entries(characterSections))$(button).onclick=()=>selectCharacterSection(key);

const managementAllowed=key=>!!managementRole&&(!['catalog','settings'].includes(key)||managementRole==='leader');
function selectManagementSection(key,load=true){
 if(!managementRole)return;if(!Object.hasOwn(managementSections,key)||!managementAllowed(key))key='people';manageChoice=key;
 for(const [k,[bid,pid]] of Object.entries(managementSections)){const allowed=managementAllowed(k),active=allowed&&k===key;$(bid).hidden=!allowed;$(pid).hidden=!active;$(bid).classList.toggle('active',active);$(bid).setAttribute('aria-pressed',String(active))}
 if(!$('managePanel').hidden){window.RFCatalogNavChanged?.();if(key==='raids')window.RFAbsenceTabChanged?.();if(load&&key==='raids')loadRaids(false);if(load&&key==='people'){loadReviews();loadKicks()}}
}
for(const [key,[button]] of Object.entries(managementSections))$(button).onclick=()=>selectManagementSection(key);
function setManagementRole(role){
 const prior=managementRole;managementRole=['leader','officer'].includes(role)?role:null;
 $('manageTab').hidden=!managementRole;$('profileReviews').hidden=!managementRole;
 (window.RFLocale?window.RFLocale.setText($('managementRoleLabel'),managementRole==='leader'?'Доступ: глава гильдии':managementRole==='officer'?'Доступ: офицер гильдии':''):$('managementRoleLabel').textContent=managementRole==='leader'?'Доступ: глава гильдии':managementRole==='officer'?'Доступ: офицер гильдии':'');
 if(managementRole){if(prior!==managementRole)selectManagementSection(manageChoice,false)}else{manageChoice='people';for(const [bid,pid] of Object.values(managementSections)){$(bid).hidden=true;$(pid).hidden=true}kickRevision++;resetManagerReads();$('kickRequests').replaceChildren();$('kickTarget').replaceChildren();if(!$('managePanel').hidden)switchDashboardTab('home')}
}
function syncTaskNavigation(m){
 const active=!!m&&m.status!=='suspended'&&current&&current.role!=='guest',key=active?m.guildId+'|'+m.role:null,changed=key!==taskGuildKey;
 if(changed&&taskGuildKey!==null)clearRaid();if(changed||!taskGuildReady)$('guildDiscovery').open=!active;taskGuildKey=key;taskGuildReady=true;
 (window.RFLocale?window.RFLocale.setText($('guildTab'),active?'Состав гильдии':'Гильдии'):$('guildTab').textContent=active?'Состав гильдии':'Гильдии');(window.RFLocale?window.RFLocale.setText($('guildHeading'),active?'Состав гильдии':'Гильдии'):$('guildHeading').textContent=active?'Состав гильдии':'Гильдии');
 for(const id of ['raidsTab','dkpTab','itemsTab','lootTab','contactsTab','auctionsTab','diceTab','awardsTab'])$(id).hidden=!active;
 $('ownDescriptionPanel').hidden=true;$('raidAttendancePanel').hidden=!active;selectCharacterSection(characterChoice);
 if(!active&&guildTaskPages.has(activeDashboardTab)){lootChoice='auctions';switchDashboardTab(current?.role==='guest'?'guild':'home')}
 if(changed&&active&&(['raids','dkp'].includes(activeDashboardTab)||activeDashboardTab==='manage'&&manageChoice==='raids'))loadRaids(false);
}
function switchDashboardTab(name){
 if(name==='loot')name=lootChoice;
 if(!Object.hasOwn(dashboardSections,name)||!current||(current.role==='guest'&&name!=='guild')||(guildTaskPages.has(name)&&!myGuild())||(name==='manage'&&!managementRole)||(name==='admin'&&current.role!=='admin'))return;
 const isLoot=lootPages.has(name);if(isLoot)lootChoice=name;
 for(const [key,[button,section]] of Object.entries(dashboardSections)){
  const active=key===name||(key==='loot'&&isLoot);$(section).hidden=!active;$(button).classList.toggle('active',active);$(button).setAttribute('aria-pressed',String(active));
 }
 activeDashboardTab=name;navRevision++;putStorage(sessionStorage,DASH_TAB_KEY,name);
 if(name==='character')selectCharacterSection(characterChoice);if(name==='guild')loadRanking();if(name==='items')$('guildGearCatalogDetails').open=true;if(name==='manage')selectManagementSection(manageChoice);
}
for(const [name,[button]] of Object.entries(dashboardSections))$(button).onclick=async()=>{
 if(name==='admin'){if(current?.role==='admin'){switchDashboardTab(name);loadAdmin()}return}
 if(name==='raids'||name==='dkp'){switchDashboardTab(name);if(activeDashboardTab===name)loadRaids(false);return}
 if(name==='items'){switchDashboardTab(name);if(activeDashboardTab===name&&!catalogData)loadCatalog();return}
 if(name==='loot'){const b=$(dashboardSections[lootChoice][0]);return b.onclick?.()}
 if(name==='auctions'){switchDashboardTab(name);if(activeDashboardTab===name)loadCatalog(false,true);return}
 if(name!=='manage'){switchDashboardTab(name);return}
 const who=current;if(!managementRole||!who||who.role==='guest')return;
 switchDashboardTab(name);if(activeDashboardTab===name)refreshManagementGrant(false);
};
let rankingRows=[],rankingRevision=0,rankingSort='combatPower',rankingDirection=-1,rankingGuildId=null,rankingOwner=null;
const rankFields=[['combatPower','sortPower','БМ'],['level','sortLevel','Уровень'],['attack','sortAttack','Атака'],['defense','sortDefense','Защита'],['accuracy','sortAccuracy','Меткость'],['evasion','sortEvasion','Уклонение'],['equipment','sortEquipment','Экипировка']];
function myGuild(){const m=guildData?.membership;return current&&current.role!=='guest'&&m?.guildId&&m.status!=='suspended'?m:null}
function clearHome(){rankingRevision++;rankingGuildId=null;rankingOwner=null;rankingRows=[];$('rankingRows').replaceChildren();$('homeRanking').hidden=true;$('rankingState').textContent='';$('rankingRefresh').disabled=false;$('homeGuildIcon').hidden=true;$('homeGuildIcon').removeAttribute('src');(window.RFLocale?window.RFLocale.setText($('homeGuildName'),'Загрузка гильдии…'):$('homeGuildName').textContent='Загрузка гильдии…');$('homeGuildRole').textContent='';$('homeGuildRole').hidden=true;delete $('homeGuildRole').dataset.kind;$('homeNoGuild').hidden=true;}
function showHomeIdentity(m,mine){if(rankingGuildId!==m?.guildId||rankingOwner!==current){rankingGuildId=null;rankingOwner=null;rankingRows=[];$('rankingRows').replaceChildren()}rfResidualParts($('homeNickname'),[['raw',current?.nickname||'—']]);const guildLabel=$('homeGuildName'),roleBadge=$('homeGuildRole');guildLabel.replaceChildren();if(m){const prefix=el('span',undefined,'rf-home-guild-prefix'),name=el('span',undefined,'rf-home-guild-actual');rfResidualParts(prefix,[['ui','Гильдия: ']]);rfResidualParts(name,[['raw',m.name]]);name.setAttribute('translate','no');guildLabel.append(prefix,name)}else rfResidualParts(guildLabel,[['ui','Вы не состоите в гильдии']]);const kind=m?.status==='suspended'?'suspended':m&&['leader','officer','member'].includes(m.role)?m.role:null;roleBadge.hidden=!kind;if(kind){roleBadge.dataset.kind=kind;rfResidualParts(roleBadge,[['ui',({suspended:'Гильдия приостановлена',leader:'Глава гильдии',officer:'Офицер',member:'Участник'})[kind]]])}else{delete roleBadge.dataset.kind;roleBadge.textContent=''};const img=$('homeGuildIcon'),icon=m?.icon||mine?.icon;img.hidden=!iconValid(icon);rfSetIconSource(img,icon);$('homeNoGuild').hidden=!!m;$('homeRanking').hidden=!myGuild();if(!myGuild()){rankingRevision++;rankingRows=[];$('rankingRows').replaceChildren()}else if(!$('guildPanel').hidden)loadRanking()}
function memberLink(nickname,id){const b=el('button',nickname,'compact member-link');b.type='button';rfResidualParts(b,[['ui','Профиль '],['raw',nickname]],'aria-label');b.onclick=()=>window.RFOpenMember?.(id,nickname);return b}
function memberListLinks(prefix,members,cls='muted'){const node=el('p',prefix,cls);if(['Были: ','Отсутствовали: ','Уважительное отсутствие: ','Добавлены: ','Убраны: '].includes(prefix))window.RFLocale?.trackText?.(node);if(!members.length)node.append(el('span','—'));for(const [i,m] of members.entries()){if(i)node.append(el('span',', '));node.append(memberLink(m.nickname,m.userId))}return node}
function rankingGearRows(){
 const m=myGuild(),data=catalogData;
 if(!m||data?.guildId!==m.guildId||catalogGuildId!==m.guildId||data.role!==m.role||data.equipmentRating?.config?.enabled!==true)return null;
 return new Map((data.equipmentRating.rows||[]).map(r=>[r.userId,r]));
}
function rfGearScoreValue(r){const n=r?.knownSubtotal??r?.score;return typeof n==='number'&&Number.isFinite(n)&&n>=0&&r?.slotCount!==0?n:null}
function renderRanking(){
 const guild=myGuild();
 if(!guild||rankingGuildId!==guild.guildId||rankingOwner!==current){$('rankingRows').replaceChildren();return}
 const activeRank=window.RFCharacterStatBuiltinFields?.(rankFields.filter(([id])=>id!=='equipment').map(([id,,name])=>[id,name]));
 const rankedFields=activeRank?rankFields.filter(([id])=>id==='equipment'||activeRank.some(([key])=>key===id)).map(([id,b,name])=>[id,b,activeRank.find(([k])=>k===id)?.[1]||name]):rankFields;
 for(const [id,b] of rankFields){const th=$(b).parentElement;if(th?.tagName?.toLowerCase()==='th')th.hidden=!rankedFields.some(([key])=>key===id)}
 if(!rankedFields.some(([id])=>id===rankingSort)){rankingSort=rankedFields[0]?.[0]||'equipment';rankingDirection=-1}
 const gear=rankingGearRows(),equipment=r=>gear?.get(r.userId),gearScore=r=>{return rfGearScoreValue(equipment(r))};
 const isRanked=r=>rankingSort==='equipment'?gearScore(r)!==null:!!r.stats;
 const rankValue=r=>rankingSort==='equipment'?gearScore(r):Number(r.stats?.[rankingSort]);
 const rows=rankingRows.slice().sort((a,b)=>{
  const ar=isRanked(a),br=isRanked(b);if(ar!==br)return ar?-1:1;
  return (ar&&br?rankingDirection*(rankValue(a)-rankValue(b)):0)||String(a.nickname).localeCompare(String(b.nickname),'ru');
 });
 for(const [key,button,label] of rankedFields)$(button).textContent=label+(rankingSort===key?(rankingDirection===-1?' ↓':' ↑'):'');
 const body=$('rankingRows');body.replaceChildren();
 const rankById=new Map(rankingRows.filter(isRanked).slice().sort((a,b)=>rankValue(b)-rankValue(a)||String(a.nickname).localeCompare(String(b.nickname),'ru')).map((r,i)=>[r.userId,i+1]));
 for(const r of rows){
  const tr=el('tr'),nick=el('th',undefined,'ranking-nick'),position=el('td');nick.setAttribute('scope','row');nick.append(memberLink(r.nickname,r.userId),(window.RFLocale?.trackText||((x)=>x))(el('small',({leader:'Глава',officer:'Офицер',member:'Участник'}[r.role]||'Участник'),'ranking-role ranking-role-'+(['leader','officer'].includes(r.role)?r.role:'member'))));
  const compare=el('td',undefined,'ranking-compare'),cb=window.RFMemberCompareCheckbox?.(r);if(cb)compare.append(cb);else compare.textContent='—';const profession=el('td',undefined,'ranking-profession');profession.append(r.profession?rfEntityTitle(r.profession.name,r.profession,'profession'):el('span','—','muted'));
  if(isRanked(r)){const rank=rankById.get(r.userId);if(rank<=3){const rankMark=el('span',String(rank),'ranking-place-medal');rankMark.dataset.place=String(rank);if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(rankMark,'rankPlace',[rank],'aria-label');else rankMark.setAttribute('aria-label',rank+' место');if(window.RFLocale)window.RFLocale.setAttr(rankMark,'title',['','Золото','Серебро','Бронза'][rank]);else rankMark.title=['','Золото','Серебро','Бронза'][rank];position.append(rankMark);tr.dataset.rankPlace=String(rank)}else position.textContent=String(rank)}else position.textContent='—';
  tr.append(position,nick,compare,profession);
  for(const [key] of rankedFields){
   if(key!=='equipment'){tr.append(el('td',r.stats?Number(r.stats[key]).toLocaleString('ru-RU'):'—'));continue}
   const x=equipment(r),score=gearScore(r),fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2}),cell=el('td',score!==null?fmt(score):'—','ranking-gear-cell');
   if(score!==null&&x?.complete===false)(window.RFLocale?window.RFLocale.setAttr(cell,"title",'Баллы за сохранённую экипировку по настроенной шкале'):cell.title='Баллы за сохранённую экипировку по настроенной шкале');
   else if(score===null)(window.RFLocale?window.RFLocale.setAttr(cell,"title",gear?'Нет рассчитанных баллов':'Рейтинг экипировки не включён или данные ещё не загружены'):cell.title=gear?'Нет рассчитанных баллов':'Рейтинг экипировки не включён или данные ещё не загружены');
   tr.append(cell)
  }
  if(!isRanked(r))tr.classList.add('unconfirmed');
  body.append(tr);
 }
 if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('rankingState'),'rankingSummary',[rows.length,rows.filter(r=>r.stats).length,gear?rows.filter(r=>gearScore(r)!==null).length:null]);else $('rankingState').textContent='Участников: '+rows.length+' · подтверждено: '+rows.filter(r=>r.stats).length+(gear?' · экипировка рассчитана: '+rows.filter(r=>gearScore(r)!==null).length:'');
}

function rfApplyRankingDirectory(members,who,gid){if(who!==current||myGuild()?.guildId!==gid)return;rankingGuildId=gid;rankingOwner=who;rankingRows=members.map(r=>({userId:r.userId,nickname:r.nickname,role:r.role,profession:r.profession||null,stats:r.current||null}));renderRanking()}
async function loadRanking(){
 if(window.RFLoadMemberDirectory)return window.RFLoadMemberDirectory();
 const m=myGuild();if(!m)return;
 const who=current,gid=m.guildId,rev=++rankingRevision;$('rankingRefresh').disabled=true;(window.RFLocale?window.RFLocale.setText($('rankingState'),'Загрузка рейтинга…'):$('rankingState').textContent='Загрузка рейтинга…');
 try{const x=await api('memberDirectory',{token:token()});if(who!==current||rev!==rankingRevision||myGuild()?.guildId!==gid)return;rfApplyRankingDirectory(x.members||[],who,gid)}
 catch(e){if(who!==current||rev!==rankingRevision)return;rankingRows=[];$('rankingRows').replaceChildren();(window.RFLocale?window.RFLocale.setText($('rankingState'),e?.code==='FORBIDDEN'?'Нет доступа к рейтингу.':'Не удалось загрузить рейтинг. Попробуйте обновить.'):$('rankingState').textContent=e?.code==='FORBIDDEN'?'Нет доступа к рейтингу.':'Не удалось загрузить рейтинг. Попробуйте обновить.')}
 finally{if(who===current&&rev===rankingRevision)$('rankingRefresh').disabled=false}
}
for(const [key,button] of rankFields)$(button).onclick=()=>{rankingDirection=rankingSort===key?-rankingDirection:-1;rankingSort=key;renderRanking()};
$('rankingRefresh').onclick=()=>{if(window.RFRefreshMemberDirectory)window.RFRefreshMemberDirectory();else loadRanking();loadCatalog()};
let kickRevision=0,kickBusy=false,adminRevision=0,adminData=null,adminBusy=false,adminReadPromise=null;
const managerListReads={review:null,kick:null};
function managerListScope(){const m=myGuild();if(!current||!m||m.role!==managementRole||!['leader','officer'].includes(m.role))return null;return {who:current,gid:m.guildId,role:m.role}}
function resetManagerReads(kind){for(const k of kind?[kind]:['review','kick']){managerListReads[k]=null;$(k==='review'?'reviewsRefresh':'kickRefresh').disabled=false}}
function managerListVisible(){return !$('dashboard').hidden&&!$('managePanel').hidden&&!$('managePeoplePane').hidden&&!document.hidden}
function currentManagerRead(kind,entry){const now=managerListScope();return managerListReads[kind]===entry&&now&&entry.who===now.who&&entry.gid===now.gid&&entry.role===now.role}
function managerListRead(kind,force,fn){
 const n=managerListScope();if(!n||!managerListVisible())return Promise.resolve();
 let entry=managerListReads[kind];if(!entry||entry.who!==n.who||entry.gid!==n.gid||entry.role!==n.role){entry={...n,at:0,backoff:0,flight:null};managerListReads[kind]=entry;if(kind==='review')$('reviewList').replaceChildren();else{$('kickRequests').replaceChildren();$('kickTarget').replaceChildren()}}
 if(entry.flight)return entry.flight;
 if(entry.backoff>Date.now()||entry.at&&Date.now()-entry.at<(force?10000:60000))return Promise.resolve();
 const button=$(kind==='review'?'reviewsRefresh':'kickRefresh');button.disabled=true;
 entry.flight=(async()=>{try{await fn(entry)}finally{if(currentManagerRead(kind,entry)){entry.flight=null;button.disabled=false}}})();return entry.flight;
}

const modErrors={FORBIDDEN:'Недостаточно прав или неверное подтверждение.',INVALID_REASON:'Укажите причину от 2 до 500 символов.',KICK_PENDING:'Уже есть открытая заявка на этого участника.',ALREADY_VOTED:'Вы уже проголосовали.',TRANSFER_FIRST:'Сначала передайте руководство активной гильдией.',GUILD_TAKEN:'Название гильдии уже занято.',INVALID_GUILD:'Проверьте название и описание гильдии.'};
function modError(e){return modErrors[e?.code]||failure(e)}
function renderKicks(x){
 const sel=$('kickTarget');sel.replaceChildren();
 for(const m of x.members||[]){const o=el('option',m.nickname+(m.role==='officer'?' · офицер':''));o.value=m.userId;window.RFLocale?.bindFormat?.(o,'uiParts',[['raw',m.nickname],...(m.role==='officer'?[['raw',' · '],['ui','офицер']]:[])]);sel.append(o)}
 (window.RFLocale?window.RFLocale.setText($('kickSubmit'),x.role==='leader'?'Исключить участника':'Создать заявку'):$('kickSubmit').textContent=x.role==='leader'?'Исключить участника':'Создать заявку');
 $('kickSubmit').disabled=!(x.members||[]).length;
 const list=$('kickRequests');list.replaceChildren();
 for(const r of x.requests||[]){
  const c=el('article',undefined,'guild-card'),status={pending:'На рассмотрении',approved:'Исключён',rejected:'Отклонено'}[r.status]||r.status;
  c.append(rfResidualParts(el('strong'),[['raw',r.target+' · '],['pending','approved','rejected'].includes(r.status)?['ui',status]:['raw',status]]),rfResidualParts(el('p',undefined,'muted'),[['ui','Инициатор: '],['raw',r.proposer]]),rfResidualParts(el('p',undefined,'guild-description'),[['ui','Причина: '],['raw',r.reason]]));
  for(const v of r.votes||[])c.append(rfResidualParts(el('p',undefined,'muted'),[['raw',v.nickname+': '],['ui',v.decision==='approve'?'за':'против']]));
  if(r.status==='pending'&&r.targetId!==current?.userId&&!r.votes.some(v=>v.userId===current?.userId)){
   const a=el('div',undefined,'guild-actions');
   a.append((window.RFLocale?.trackText||((x)=>x))(guildBtn(x.role==='leader'?'Подтвердить исключение':'Голосовать за',()=>kickAction('kickVote',{requestId:r.id,decision:'approve'},'Голос учтён.'))),(window.RFLocale?.trackText||((x)=>x))(guildBtn(x.role==='leader'?'Отклонить заявку':'Голосовать против',()=>kickAction('kickVote',{requestId:r.id,decision:'reject'},'Голос учтён.'))));c.append(a);
  }
  list.append(c);
 }
 if(!(x.requests||[]).length)list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Заявок пока нет.','muted')));
}
function loadKicks(force=false){if(kickBusy)return Promise.resolve();return managerListRead('kick',force===true,loadKicksFetch)}
async function loadKicksFetch(entry){
 if(!current||!managementRole)return;const who=current,rev=++kickRevision;
 (window.RFLocale?window.RFLocale.setText($('kickState'),'Загрузка…'):$('kickState').textContent='Загрузка…');
 try{const x=await api('kickList',{token:token()});if(who===current&&rev===kickRevision&&currentManagerRead('kick',entry)){entry.at=Date.now();entry.backoff=0;renderKicks(x);$('kickState').textContent=''}}
 catch(e){if(who===current&&rev===kickRevision&&currentManagerRead('kick',entry)){entry.backoff=Date.now()+45000;$('kickState').textContent=modError(e)}}
}
async function kickAction(action,payload,success){
 if(kickBusy||!current||!managementRole)return;const who=current;const rev=++kickRevision;kickBusy=true;
 try{const x=await api(action,{...payload,token:token()});if(who!==current||rev!==kickRevision||!managementRole)return;resetManagerReads('kick');$('kickRefresh').disabled=false;renderKicks(x);$('kickReason').value='';$('kickState').textContent=success;loadRanking();loadGuilds()}
 catch(e){if(who===current&&rev===kickRevision)$('kickState').textContent=modError(e)}
 finally{kickBusy=false}
}
$('kickRefresh').onclick=()=>loadKicks(true);
$('kickForm').onsubmit=async e=>{e.preventDefault();const targetId=$('kickTarget').value,reason=$('kickReason').value;if(!targetId||!reason.trim())return;if(managementRole==='leader'&&!(await window.RFDialog.ask(window.RFDialog.t('Исключить участника из гильдии? Его аккаунт и история сохранятся.'))))return;kickAction('kickRequest',{targetId,reason},managementRole==='leader'?'Участник исключён.':'Заявка создана; ваш голос за учтён.')};
const adminLabels={active:'Активен',blocked:'Заблокирован',deleted:'Удалён в архив',suspended:'Приостановлена'};
function clearAdmin(){siteAccessAdmin=null;siteAccessBusy=false;$('adminSiteMode').disabled=true;$('adminRegistrationEnabled').disabled=true;$('adminGuestEnabled').disabled=true;$('adminSiteAccessSave').disabled=true;$('adminSiteAccessStatus').textContent='';adminRevision++;adminData=null;adminBusy=false;adminReadPromise=null;$('adminRefresh').disabled=false;$('adminState').textContent='';$('adminUserCount').textContent='';$('adminTab').hidden=true;$('adminUsers').replaceChildren();$('adminGuilds').replaceChildren();$('adminAudit').replaceChildren();$('adminSearch').value=''}
function adminButton(label,fn,aria=label){const b=el('button',label,'compact');b.type='button';b.disabled=adminBusy;b.onclick=fn;return rfCatalogActionIcon(b,label,aria)}
async function adminConfirm(target,description){
 const reason=(await window.RFDialog.input(description+window.RFDialog.t('\nПричина (обязательно):')));if(!reason||reason.trim().length<2)return null;
 const confirm=(await window.RFDialog.input(window.RFDialog.t('Для подтверждения введите точно: ')+target));return confirm===target?{reason:reason.trim(),confirm}:null;
}
function adminCompactTable(host,headers){
 const wrap=el('div',undefined,'admin-compact-scroll'),table=el('table',undefined,'admin-compact-table'),head=el('thead'),row=el('tr'),body=el('tbody');(window.RFLocale?window.RFLocale.setAttr(table,'aria-label',headers[0]==='Позывной'?'Пользователи сайта':'Гильдии сайта'):table.setAttribute('aria-label',headers[0]==='Позывной'?'Пользователи сайта':'Гильдии сайта'));for(const h of headers){const th=(window.RFLocale?.trackText||((x)=>x))(el('th',h));th.setAttribute('scope','col');row.append(th)}head.append(row);table.append(head,body);wrap.append(table);host.replaceChildren(wrap);return body
}
function adminCompactCell(value,cls=''){return el('td',value,cls)}
function adminCompactEmpty(body,columns,text){const row=el('tr'),cell=(window.RFLocale?.trackText||((x)=>x))(adminCompactCell(text,'muted'));cell.setAttribute('colspan',String(columns));row.append(cell);body.append(row)}
function renderAdminUsers(resetScroll=false){
 if(!adminData||current?.role!=='admin')return;
 const host=$('adminUsers'),oldScroll=resetScroll?0:host.querySelector('.admin-compact-scroll')?.scrollTop||0;
 const term=String($('adminSearch').value||'').trim().toLowerCase();
 const all=[...(adminData.users||[])].sort((a,b)=>String(a.nickname).localeCompare(String(b.nickname),undefined,{numeric:true,sensitivity:'base'})||String(a.userId).localeCompare(String(b.userId)));
 const users=adminCompactTable(host,['Позывной','Гильдия','Статус','Действия']);let userCount=0;const bulkUsers=[];
 for(const u of all){
  if(term&&!String(u.nickname).toLowerCase().includes(term)&&!String(u.accountOwnerNickname||'').toLowerCase().includes(term)&&!String(u.adminEdit?.loginHandle||'').toLowerCase().includes(term))continue;
  const c=el('tr'),controls=el('div',undefined,'guild-actions admin-compact-actions'),nick=adminCompactCell(undefined,'admin-compact-name'),statusCell=(window.RFLocale?.trackText||((x)=>x))(adminCompactCell(adminLabels[u.status]||u.status,'admin-compact-status'));
  nick.append(el('strong',u.nickname));if(u.accountType){const relation=el('small',undefined,'hint');relation.dataset.rfAccountKind=u.accountType;relation.dataset.rfAccountOwner=String(u.accountOwnerNickname||'');relation.dataset.rfAccountOwnerStatus=String(u.accountOwnerStatus||'');relation.dataset.rfAccountCount=String(u.accountCharacterCount||0);relation.textContent=window.RFAccountAdminMeta?.(relation)|| (u.accountType==='character'?'Персонаж аккаунта: '+(u.accountOwnerNickname||'—'):'Основной аккаунт · персонажей: '+(u.accountCharacterCount||0));nick.append(relation)}if(u.role==='admin')nick.append((window.RFLocale?.trackText||((x)=>x))(el('small','Администратор сайта','hint')));c.append(nick,adminCompactCell(u.guild||'—'),statusCell);userCount++;
  if(u.role!=='admin'){
   if(u.adminEdit?.canEdit||u.adminEdit?.pending){const edit=adminButton('Изменить',()=>window.RFAdminUserEdit?.open(u),'Изменить · '+u.nickname);edit.dataset.adminUserEdit=u.userId;controls.append(edit)}
   const actions=u.status==='active'?[['Блокировать','blocked'],['Удалить в архив','deleted']]:[['Восстановить','active'],...(u.status==='blocked'?[['Удалить в архив','deleted']]:[])];
   for(const [label,status] of actions)controls.append(adminButton(label,async ()=>{const p=(await adminConfirm(u.nickname,window.RFDialog.t(label)+window.RFDialog.t(' аккаунт ')+u.nickname+'?'+(window.RFAccountAdminScope?.(u,status)||'')));if(p)adminAction('adminUserStatus',{userId:u.userId,status,...p})},label+' · '+u.nickname));
   if(['active','blocked'].includes(u.status))bulkUsers.push({id:u.userId,node:c,cell:nick,name:u.nickname,run:reason=>{const live=adminData?.users?.find(y=>y.userId===u.userId);return live&&live.role!=='admin'&&['active','blocked'].includes(live.status)&&live.nickname===u.nickname?adminAction('adminUserStatus',{userId:u.userId,status:'deleted',reason,confirm:u.nickname}):false}});
  }else controls.append((window.RFLocale?.trackText||((x)=>x))(el('span','Защищённый аккаунт','hint')));
  const actions=adminCompactCell(undefined,'admin-compact-actions-cell');actions.append(controls);c.append(actions);users.append(c);
 }
 if(!userCount)adminCompactEmpty(users,4,'Нет пользователей по запросу.');
 rfBulkMount($('adminUsers'),'admin-users',bulkUsers,{site:true,allowed:()=>current?.role==='admin',typed:true,reason:true,label:'Удалить выбранных в архив',warning:window.RFAccountAdminBulkWarning?.()||'Аккаунты будут перемещены в архив. Администраторы исключены из выбора; история сохраняется.',report:s=>{$('adminState').textContent=s}});
 const viewport=host.querySelector('.admin-compact-scroll');
 viewport.tabIndex=0;
 if(window.RFLocale?.setAttr)window.RFLocale.setAttr(viewport,'aria-label','Пользователи сайта');else viewport.setAttribute('aria-label','Пользователи сайта');
 viewport.scrollTop=oldScroll;
 $('adminUserCount').textContent=term?userCount+' / '+all.length:String(all.length);
}
function renderAdmin(){
 if(!adminData||current?.role!=='admin')return;
 if(adminData.access)siteAccessRenderAdmin(adminData.access);
 renderAdminUsers();
 const guilds=adminCompactTable($('adminGuilds'),['Гильдия','Глава','Состав','Статус','Описание','Действия']);let guildCount=0;
 for(const g of adminData.guilds||[]){
  const c=el('tr'),controls=el('div',undefined,'guild-actions admin-compact-actions'),name=adminCompactCell(undefined,'admin-compact-name');name.append(el('strong',g.name));c.append(name,adminCompactCell(g.leader||'—'),adminCompactCell(String(g.members.length),'admin-compact-number'),(window.RFLocale?.trackText||((x)=>x))(adminCompactCell(g.status==='active'?'Активна':adminLabels[g.status]||g.status,'admin-compact-status')),adminCompactCell(g.description||'—','admin-compact-description'));guildCount++;
  controls.append((window.RFLocale?.trackText||((x)=>x))(adminButton('Изменить',async ()=>{
   const name=(await window.RFDialog.input(window.RFDialog.t('Название гильдии:'),g.name));if(name===null)return;
   const description=(await window.RFDialog.input(window.RFDialog.t('Описание гильдии:'),g.description||''));if(description===null)return;
   const p=(await adminConfirm(g.name,window.RFDialog.t('Изменить название или описание?')));if(p)adminAction('adminGuildEdit',{guildId:g.guildId,name,description,...p})
  },'Изменить гильдию · '+g.name)));
  const status=g.status==='active'?'suspended':'active',label=status==='suspended'?'Приостановить':'Восстановить';
  controls.append(adminButton(label,async ()=>{const p=(await adminConfirm(g.name,window.RFDialog.t(label)+window.RFDialog.t(' гильдию?')));if(p)adminAction('adminGuildStatus',{guildId:g.guildId,status,...p})},label+' · '+g.name));
  const members=g.members.filter(m=>m.role!=='leader');
  if(members.length)controls.append((window.RFLocale?.trackText||((x)=>x))(adminButton('Передать руководство',async ()=>{
   const nick=(await window.RFDialog.input(window.RFDialog.t('Позывной нового главы:\n')+members.map(m=>m.nickname).join(', ')));const member=members.find(m=>m.nickname===nick);if(!member)return;
   const p=(await adminConfirm(g.name,window.RFDialog.t('Передать руководство ')+member.nickname+'?'));if(p)adminAction('adminGuildTransfer',{guildId:g.guildId,userId:member.userId,...p})
  },'Передать руководство · '+g.name)));
  const actions=adminCompactCell(undefined,'admin-compact-actions-cell');actions.append(controls);c.append(actions);guilds.append(c);
 }
 if(!guildCount)adminCompactEmpty(guilds,6,'Гильдий пока нет.');
 const history=$('adminAudit');history.replaceChildren();
 for(const a of adminData.audit||[]){let d={};try{d=JSON.parse(a.result)}catch{}const c=el('article',undefined,'guild-card');c.append(el('strong',d.nickname||d.name||'Изменение'),el('p',a.at+' · '+a.action+' · '+(d.status||''),'muted'),el('p',d.reason||'','guild-description'));history.append(c)}
 if(!(adminData.audit||[]).length)history.append((window.RFLocale?.trackText||((x)=>x))(el('p','Действий пока нет.','muted')));
}
// Session-only snapshot. Opening the admin panel again and filtering do not read the server.
// A deliberate Refresh or a successful admin mutation supplies the new authoritative snapshot.
function loadAdmin(force=false){
 if(current?.role!=='admin'||adminBusy)return Promise.resolve(false);
 if(adminReadPromise)return adminReadPromise;
 if(adminData&&force!==true)return Promise.resolve(true);
 const who=current,rev=++adminRevision;
 $('adminRefresh').disabled=true;
 (window.RFLocale?window.RFLocale.setText($('adminState'),'Загрузка…'):$('adminState').textContent='Загрузка…');
 const pending=(async()=>{
  try{const x=await api('adminList',{token:token()});if(who!==current||rev!==adminRevision)return false;adminData=x;renderAdmin();$('adminState').textContent='';return true}
  catch(e){if(who===current&&rev===adminRevision){$('adminState').textContent=modError(e);if(['FORBIDDEN','EXPIRED'].includes(e?.code)){clearAdmin();switchDashboardTab('character')}}return false}
 })();
 adminReadPromise=pending;
 pending.finally(()=>{if(adminReadPromise===pending){adminReadPromise=null;if(who===current)$('adminRefresh').disabled=false}});
 return pending;
}
async function adminAction(action,payload){
 if(adminBusy||current?.role!=='admin')return;const who=current,rev=++adminRevision;adminReadPromise=null;$('adminRefresh').disabled=true;adminBusy=true;(window.RFLocale?window.RFLocale.setText($('adminState'),'Сохраняем…'):$('adminState').textContent='Сохраняем…');
 try{const x=await api(action,{...payload,token:token()});if(who!==current||rev!==adminRevision)return;adminData=x;adminBusy=false;renderAdmin();(window.RFLocale?window.RFLocale.setText($('adminState'),'Изменение сохранено в журнале.'):$('adminState').textContent='Изменение сохранено в журнале.');loadGuilds();return true}
 catch(e){if(who===current&&rev===adminRevision){$('adminState').textContent=modError(e);if(['FORBIDDEN','EXPIRED'].includes(e?.code)){clearAdmin();switchDashboardTab('character')}}return false}
 finally{if(who===current&&rev===adminRevision){adminBusy=false;$('adminRefresh').disabled=false}}
}
$('adminRefresh').onclick=()=>loadAdmin(true);$('adminSearch').oninput=()=>renderAdminUsers(true);
let raidCacheAt=0,raidReadActive=0,raidReadPromise=null,raidDkpEpoch=0;
const raidReadVisible=()=>!document.hidden&&!$('dashboard').hidden&&(['raids','dkp'].includes(activeDashboardTab)||activeDashboardTab==='manage'&&manageChoice==='raids');
function invalidateRaidDkp(external=false){raidCacheAt=0;raidDkpEpoch++;if(external&&raidReadVisible()&&!raidReadActive&&!raidBusy)setTimeout(()=>{if(raidReadVisible())loadRaids(false)},0)}
window.RFDkpExternalChanged=()=>{invalidateRaidDkp(true);window.RFHomeDkpChanged?.()};
let raidData=null,raidFiles=[],raidURLs=[],raidGen=0,raidVersion=0,raidBusy=false,raidOCRBusy=false,raidEditing=null,raidSelected=new Set(),raidOcrSource=new Map(),raidOcrAttempted=false;
const raidErrors={INVALID_SCHEDULE_RAID:'Мероприятие или шаблон изменились. Обновите рейды и выберите снова.',SCHEDULE_RAID_ALREADY_LINKED:'По этому мероприятию уже есть заявка или подтверждённый рейд. Обновите список.',RAID_TYPE_DELETED:'Шаблон уже удалён. Создайте новый рейд; прежняя история сохранена.',RAID_TYPE_CHANGED:'Название рейда изменилось. Обновите каталог и подтвердите заново.',NO_GUILD:'Вступите в гильдию, чтобы участвовать в рейдах.',INVALID_RAID:'Проверьте название и стоимость рейда.',INVALID_ROSTER:'Выберите хотя бы одного действующего участника гильдии.',RAID_DUPLICATE:'Один из этих скриншотов уже отправлен на этот или другой рейд.',RAID_NEAR_DUPLICATE:'Похожий рейд уже подтверждён в последние 30 минут.',RAID_TAKEN:'Рейд с таким названием уже есть.',NO_RAID:'Заявка уже обработана.',INVALID_IMAGE:'Загрузите от 1 до 10 изображений.',FORBIDDEN:'Недостаточно прав.'};
Object.assign(raidErrors,{EVENT_POLICY_INVALID:'Проверьте категорию и настройки мероприятия.',LOOT_CHANGED:'Список лута изменился. Обновите рейд и проверьте выбранные предметы.',INVALID_LOOT:'Проверьте выбранные предметы.',LOOT_LIMIT:'В рейде можно отметить не более 100 предметов.',INVALID_CATALOG:'Один из выбранных предметов архивирован или недоступен. Проверьте каталог.'});
const raidError=e=>raidErrors[e?.code]||failure(e);
const raidDate=x=>{try{return new Date(x).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})}catch{return x||''}};
function clearRaidFiles(){window.RFOCR?.cancelRegions();raidGen++;raidOCRBusy=false;$('raidSkipOCR').hidden=true;raidFiles=[];raidURLs.forEach(u=>URL.revokeObjectURL(u));raidURLs=[];raidSelected.clear();raidOcrSource.clear();raidOcrAttempted=false;if($('raidManualReport')){$('raidManualReport').checked=false;drawRaidReportMode()}$('raidFiles').value='';$('raidRaw').value='';resetRaidNickMatches();$('raidPreviews').replaceChildren();$('raidOcrState').textContent='';$('raidMatchState').textContent='';$('raidRoster').replaceChildren()}
function clearRaid(){rfInlineBefore('raidCatalogForm');resetCompletedRaids();$('raidCalendarOccurrence').value='';delete $('raidCalendarOccurrence').dataset.touched;delete $('raidCalendarOccurrence').dataset.raidType;$('raidCalendarOccurrence').replaceChildren();$('raidSelectedIcon').hidden=true;$('raidSelectedIcon').removeAttribute('src');iconReset('raidIcon',null,false);raidVersion++;raidData=null;raidCacheAt=0;raidReadActive=0;raidReadPromise=null;raidDkpEpoch++;raidBusy=false;raidEditing=null;clearRaidFiles();$('raidContent').hidden=true;$('raidCatalogManage').hidden=true;$('dkpLedgerPanel').hidden=true;$('raidBalance').textContent='—';$('dkpRaidState').textContent='';$('raidRequests').replaceChildren();$('raidCatalog').replaceChildren();rfInlineReset('raidCatalogForm',false);$('raidCatalogReadRows').replaceChildren();$('manageRaidState').textContent='';$('raidLedger').replaceChildren();$('raidState').textContent=''}
// OCR suggestions are local to the current raid form and current guild roster.
// Manual check/uncheck decisions override automatic matches until the draft is reset.
const raidManualSelection=new Map(),raidNickChoices=new Map();
function raidNickLiteral(s){return String(s??'').normalize('NFKC').trim().toLowerCase()}
function raidNorm(s){
 const dict={'а':'a','в':'b','е':'e','к':'k','м':'m','н':'h','о':'o','р':'p','с':'c','т':'t','у':'y','х':'x','і':'i'};
 return raidNickLiteral(s).replace(/[авекмнорстухі]/g,x=>dict[x]).replace(/\s+/g,'');
}
function raidNickVisual(s){return raidNorm(s).replace(/[0o]/g,'o').replace(/[1il|!]/g,'i').replace(/[5s]/g,'s').replace(/[8b]/g,'b').replace(/[3з]/g,'з')}
function raidDist(a,b){let d=Array.from({length:b.length+1},(_,i)=>i),prev=null;for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++){n[j]=Math.min(n[j-1]+1,d[j]+1,d[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])n[j]=Math.min(n[j],prev[j-2]+1)}prev=d;d=n}return d[b.length]}
function raidNickSubsequence(a,b){
 if(a.length<3||a.length>=b.length||a.length/b.length<.45)return false;
 let at=0;for(const c of b)if(c===a[at])at++;return at===a.length
}
function raidNickMatch(raw,members){
 const n=raidNorm(raw),exact=n?members.filter(m=>raidNorm(m.nickname)===n):[];
 if(exact.length===1)return {auto:exact[0].userId,options:exact,reason:raidNickLiteral(raw)===raidNickLiteral(exact[0].nickname)?'Точное совпадение':'Совпадение после нормализации'};
 if(exact.length>1)return {options:exact,reason:'Несколько совпадений — проверьте',candidateReasons:new Map(exact.map(m=>[m.userId,'Совпадение после нормализации']))};
 if(!n)return {options:[],reason:'Не найдено'};
 const prefix=n.slice(0,3),prefixMatches=n.length>=3?members.filter(m=>raidNorm(m.nickname).startsWith(prefix)):[];
 const visual=raidNickVisual(raw),found=[];
 for(const m of members){
  const k=raidNorm(m.nickname);if(!k)continue;const d=raidDist(n,k),vd=raidDist(visual,raidNickVisual(m.nickname)),len=Math.max(n.length,k.length),min=Math.min(n.length,k.length);
  const pref=prefixMatches.includes(m),uniquePrefix=pref&&prefixMatches.length===1,subsequence=raidNickSubsequence(n,k)||raidNickSubsequence(visual,raidNickVisual(m.nickname));
  let rank,reason;
  if(min>=3&&visual===raidNickVisual(m.nickname)){rank=0;reason='Похожие символы — проверьте'}
  else if(uniquePrefix){rank=1;reason='Уникальные первые 3 символа — проверьте'}
  else if(pref){rank=2;reason='Первые 3 символа совпадают — проверьте'}
  else if(subsequence){rank=3;reason='Буквы совпадают по порядку — проверьте'}
  else if(min>=4&&(d<=1||vd<=1||len>=8&&d<=2)){rank=4;reason='Похожее написание — проверьте'}
  else continue;
  found.push({m,rank,d,vd,reason})
 }
 found.sort((a,b)=>a.rank-b.rank||a.d-b.d||a.vd-b.vd||String(a.m.nickname).localeCompare(String(b.m.nickname)));
 return {options:found.slice(0,5).map(x=>x.m),reason:found.length>1?'Несколько похожих — проверьте':found[0]?.reason||'Не найдено',candidateReasons:new Map(found.slice(0,5).map(x=>[x.m.userId,x.reason]))};
}
function raidRawNames(){const seen=new Set(),out=[];for(const value of $('raidRaw').value.split(/\r?\n|[,;]+/)){const raw=value.trim(),key=raidNickLiteral(raw);if(!key||seen.has(key))continue;seen.add(key);out.push({key,raw})}return out}
function raidResolveNames(){
 const members=raidData?.members||[],ids=new Set(members.map(m=>m.userId)),rows=raidRawNames();
 const keys=new Set(rows.map(r=>r.key));for(const key of raidNickChoices.keys())if(!keys.has(key))raidNickChoices.delete(key);
 for(const id of raidManualSelection.keys())if(!ids.has(id))raidManualSelection.delete(id);
 raidSelected.clear();for(const r of rows){r.match=raidNickMatch(r.raw,members);
  if(raidNickChoices.has(r.key)&&raidNickChoices.get(r.key)!==null&&!ids.has(raidNickChoices.get(r.key)))raidNickChoices.delete(r.key);
  r.explicit=raidNickChoices.has(r.key);r.chosen=r.explicit?raidNickChoices.get(r.key):r.match.auto||null;
  if(r.chosen&&ids.has(r.chosen))raidSelected.add(r.chosen);
 }
 for(const [id,on] of raidManualSelection)if(on)raidSelected.add(id);else raidSelected.delete(id);
 return rows
}
function raidNickText(tag,label,cls){return (window.RFLocale?.trackText||((x)=>x))(el(tag,label,cls))}
function paintRaidNickTable(rows){
 const body=$('raidNickRows'),members=raidData?.members||[],gen=raidGen,who=current;body.replaceChildren();
 $('raidNickTable').hidden=!rows.length;
 $('raidNickEmpty').hidden=!!rows.length;
 for(const r of rows){
  const row=el('tr'),raw=el('td',r.raw),pick=el('td'),status=el('td');
  raw.className='raid-nick-raw';const select=el('select');select.name='raidNickMatch';const aria='Участник для распознанного позывного';
  if(window.RFLocale?.setAttr)window.RFLocale.setAttr(select,'aria-label',aria);else select.setAttribute('aria-label',aria);
  const blank=raidNickText('option','Не выбирать');blank.value='';select.append(blank);
  // The full roster is already below the table. Keep each selector small even for 10 screenshots.
  const suggested=r.match.options.slice(),chosenMember=members.find(m=>m.userId===r.chosen);
  if(chosenMember&&!suggested.some(m=>m.userId===chosenMember.userId))suggested.push(chosenMember);
  for(const m of suggested){const opt=el('option',m.nickname);opt.value=m.userId;select.append(opt)}
  select.value=r.chosen||'';select.disabled=!suggested.length;select.onchange=()=>{
   if(gen!==raidGen||who!==current||!raidRawNames().some(x=>x.key===r.key))return;
   const id=select.value||null;if(id&&!raidData?.members?.some(m=>m.userId===id))return;
   raidNickChoices.set(r.key,id);if(id)raidManualSelection.delete(id);drawRaidRoster()
  };pick.append(select);
  const excluded=r.chosen&&!raidSelected.has(r.chosen),label=r.chosen?(excluded?'Снята галочка':r.explicit?'Выбрано вручную':r.match.reason):r.explicit?'Не выбрано':r.match.reason;
  status.append(raidNickText('span',label,r.chosen&&!excluded?'raid-nick-ok':'muted'));
  if(!r.chosen&&!r.explicit&&suggested.length){for(const m of suggested){const reason=r.match.candidateReasons?.get(m.userId);const line=el('small',undefined,'raid-nick-suggestions');rfResidualParts(line,[['raw',m.nickname],...(reason?[['raw',' · '],['ui',reason]]:[])]);status.append(line)}}
  row.append(raw,pick,status);body.append(row)
 }
 const unresolved=rows.filter(r=>!r.chosen&&!r.explicit).length;
 rfResidualParts($('raidMatchState'),[['ui','Распознанных позывных: '],['raw',rows.length],['ui',' · Требуют уточнения: '],['raw',unresolved],['ui','. Проверьте галочки перед отправкой.']])
}
function resetRaidNickMatches(){raidManualSelection.clear();raidNickChoices.clear();$('raidNickRows').replaceChildren();$('raidNickTable').hidden=true;$('raidNickEmpty').hidden=false}
function raidRoster(container,members,selected,onchange){
 container.replaceChildren();for(const m of members){
  const lb=el('label'),cb=el('input');cb.type='checkbox';cb.checked=selected.has(m.userId);cb.value=m.userId;
  cb.onchange=()=>{if(cb.checked)selected.add(m.userId);else selected.delete(m.userId);onchange?.(m.userId,cb.checked)};lb.append(cb,el('span',m.nickname));container.append(lb);
 }
}
function rfRaidRegPeople(container,label,rows){const line=el('p',undefined,'hint'),title=(window.RFLocale?.trackText||((x)=>x))(el('strong',label));line.append(title,el('span',' ('+(rows?.length||0)+'): '));for(const [i,m] of (rows||[]).entries()){if(i)line.append(el('span',', '));line.append(memberLink(m.nickname,m.userId))}if(!rows?.length)line.append(el('span','—'));container.append(line)}
function rfRaidRegistrationBlock(reg,open=false){if(!reg)return null;const out=el('details',undefined,'guild-card rf-raid-registration'),summary=(window.RFLocale?.trackText||((x)=>x))(el('summary','Запись и фактическое участие'));out.open=open;out.append(summary);
 rfRaidRegPeople(out,'Записались',reg.yes);rfRaidRegPeople(out,'Резерв',reg.reserve);rfRaidRegPeople(out,'Отказались',reg.no);
 if(reg.source==='manual')out.append(raidNickText('p','Ручной отчёт без скриншота.','hint'));
 if(reg.ocrKnown){rfRaidRegPeople(out,'Распознаны / сопоставлены по скриншоту',reg.ocr);const seen=new Set(reg.ocr.map(m=>m.userId)),planned=new Set([...reg.yes,...reg.reserve].map(m=>m.userId));rfRaidRegPeople(out,'Записались, но не распознаны',reg.yes.filter(m=>!seen.has(m.userId)));rfRaidRegPeople(out,'Распознаны без предварительной записи',reg.ocr.filter(m=>!planned.has(m.userId)))}
 if(reg.source!=='unreported')rfRaidRegPeople(out,'Состав заявки',reg.submitted);
 if(reg.confirmed){rfRaidRegPeople(out,'Фактически подтверждены',reg.actual);rfRaidRegPeople(out,'Записались, но не пришли',reg.missing);rfRaidRegPeople(out,'Пришли без записи',reg.withoutSignup);if(reg.afterDecline?.length)rfRaidRegPeople(out,'Пришли после отказа',reg.afterDecline)}
 else if(reg.source!=='unreported')out.append(raidNickText('p','Фактический состав будет известен после подтверждения.','hint'));return out}
window.RFRaidRegistrationBlock=rfRaidRegistrationBlock;
function raidCalendarChoice(){const value=$('raidCalendarOccurrence').value;return (raidData?.calendarOccurrences||[]).find(q=>JSON.stringify({scheduleId:q.scheduleId,occurrenceAt:q.occurrenceAt,revision:q.revision})===value)||null}
function raidOcrMemberIds(){const members=raidData?.members||[],valid=new Set(members.map(m=>m.userId)),ids=new Set();for(const [key,raw] of raidOcrSource){const chosen=raidNickChoices.has(key)?raidNickChoices.get(key):raidNickMatch(raw,members).auto;if(chosen&&valid.has(chosen))ids.add(chosen)}return [...ids].slice(0,100)}
function paintRaidUploadComparison(){const root=$('raidUploadComparison');if(!root)return;root.replaceChildren();const q=raidCalendarChoice();root.hidden=!q?.registration;if(root.hidden)return;const members=new Map((raidData?.members||[]).map(m=>[m.userId,m])),people=ids=>ids.map(id=>members.get(id)).filter(Boolean),reg={...q.registration,source:'unreported',ocrKnown:raidOcrAttempted,ocr:people(raidOcrMemberIds())};root.append(rfRaidRegistrationBlock(reg,true));rfRaidRegPeople(root,'Итоговый выбранный состав',people([...raidSelected]));$('raidUseSignups').disabled=!q.registration.yes?.length}
function drawRaidReportMode(){const field=$('raidManualReport'),wrap=$('raidManualReportOption'),file=$('raidFiles');if(!field||!wrap||!file)return;const permitted=['leader','officer'].includes(raidData?.role);wrap.hidden=!permitted;if(!permitted)field.checked=false;const manual=permitted&&field.checked;file.required=!manual;file.disabled=manual;$('raidOCRMode').disabled=manual;$('raidUseSignups').hidden=!manual;if(window.RFLocale)window.RFLocale.setText($('raidSubmit'),manual?'Создать ручной отчёт':'Отправить на проверку');else $('raidSubmit').textContent=manual?'Создать ручной отчёт':'Отправить на проверку';paintRaidUploadComparison()}
function raidCount(){if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('raidCount'),'raidSelected',[raidSelected.size]);else $('raidCount').textContent='Выбрано участников: '+raidSelected.size}
function drawRaidRoster(){
 const rows=raidResolveNames();raidRoster($('raidRoster'),raidData?.members||[],raidSelected,(id,on)=>{raidManualSelection.set(id,on);raidCount();paintRaidNickTable(rows);paintRaidUploadComparison()});raidCount();paintRaidNickTable(rows);paintRaidUploadComparison()
}
function matchRaid(){if(raidData)drawRaidRoster()}
async function selectRaidFiles(){
 clearRaidFilesExceptInput();
 const files=[...$('raidFiles').files||[]];
 if(!files.length)return;
 if(files.length>10||files.some(f=>!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>20*1024*1024)){$('raidFiles').value='';(window.RFLocale?window.RFLocale.setText($('raidOcrState'),'Выберите 1–10 снимков PNG, JPG или WebP до 20 МБ каждый.'):$('raidOcrState').textContent='Выберите 1–10 снимков PNG, JPG или WebP до 20 МБ каждый.');return}
 raidFiles=files;const generation=raidGen,who=current;raidOCRBusy=true;$('raidSkipOCR').hidden=false;$('raidSubmit').disabled=true;
 for(const f of files){const url=URL.createObjectURL(f);raidURLs.push(url);const im=el('img');im.src=url;im.alt=f.name;im.onclick=()=>openZoom(url);$('raidPreviews').append(im)}
 const names=new Map(),manual=$('raidOCRMode').value==='regions';let count=0,failed=0;
 for(let i=0;i<files.length;i++){
  if(generation!==raidGen||who!==current)return;
  rfResidualParts($('raidOcrState'),[['ui',"Распознаём снимок "],['raw',i+1],['ui'," из "],['raw',files.length],['raw',"…"]]);
  try{const x=manual?await window.RFOCR.chooseRegions(files[i],[{key:'names',label:'Позывные'}],{names:true,templateKey:JSON.stringify([current?.userId,myGuild()?.guildId,'raid'])}):await window.RFOCR.readRaid(files[i]);if(generation!==raidGen||who!==current)return;if(!x){failed++;continue}raidOcrAttempted=true;count+=x.count??x.names.length;const additions=[];for(const name of x.names){const key=raidNickLiteral(name);if(!key||names.has(key))continue;names.set(key,name);raidOcrSource.set(key,name);additions.push(name)}if(additions.length){const old=$('raidRaw').value.trim(),present=new Set(raidRawNames().map(r=>r.key));$('raidRaw').value=[old,...additions.filter(n=>!present.has(raidNickLiteral(n)))].filter(Boolean).join('\n')}matchRaid()}
  catch{failed++}
 }
 if(generation!==raidGen||who!==current)return;
 matchRaid();
 rfResidualParts($('raidOcrState'),[['ui',"Найдено "],['raw',names.size],['ui'," уникальных позывных"],...(manual?[['raw','.']]:[['ui'," из "],['raw',count],['ui'," ячеек."]]),...(failed?[['ui'," Некоторые снимки не распознаны."]]:[]),['ui'," Проверьте состав вручную."]]);
 raidOCRBusy=false;$('raidSkipOCR').hidden=true;$('raidSubmit').disabled=!!window.RFFreeze?.blocked('raid');
}
function clearRaidFilesExceptInput(){window.RFOCR?.cancelRegions();raidGen++;raidOCRBusy=false;$('raidSkipOCR').hidden=true;$('raidSubmit').disabled=!!window.RFFreeze?.blocked('raid');raidFiles=[];raidURLs.forEach(u=>URL.revokeObjectURL(u));raidURLs=[];raidSelected.clear();raidOcrSource.clear();raidOcrAttempted=false;$('raidRaw').value='';resetRaidNickMatches();$('raidPreviews').replaceChildren();$('raidOcrState').textContent='';$('raidMatchState').textContent='';drawRaidRoster()}
/* officer raid catalog creation */
function raidCatalogEdit(t){if(!['leader','officer'].includes(raidData?.role))return;iconReset('raidIcon',t?.icon,raidData?.role==='leader');raidEditing=t?.id||null;$('raidCatalogForm').hidden=false;$('raidName').value=t?.name||'';$('raidCost').value=t?.dkp??'';$('raidBmBonus').checked=t?.bmBonus===true;(window.RFLocale?window.RFLocale.setText($('raidTypeSave'),t?'Сохранить изменения':'Создать рейд'):$('raidTypeSave').textContent=t?'Сохранить изменения':'Создать рейд');$('raidTypeCancel').hidden=!t;window.RFUniversalEvents?.form(t,raidData?.role)}
function resetRaidCatalog(){iconReset('raidIcon',null,raidData?.role==='leader');raidEditing=null;$('raidCatalogForm').hidden=!['leader','officer'].includes(raidData?.role);$('raidName').value='';$('raidCost').value='';$('raidBmBonus').checked=false;(window.RFLocale?window.RFLocale.setText($('raidTypeSave'),'Создать рейд'):$('raidTypeSave').textContent='Создать рейд');$('raidTypeCancel').hidden=true;window.RFUniversalEvents?.form(null,raidData?.role);rfInlineReset('raidCatalogForm')}
function raidButton(label,fn){const b=el('button',label,'compact');b.type='button';b.onclick=fn;return b}
// Compact completed raid history. Only one selected card builds the detailed roster.
let raidCompletedLimit=12,raidCompletedData=null,raidCompletedExpanded=null,raidCompletedGeneration=0,raidCompletedPageBusy=false,raidCompletedDetails=new Map(),raidCompletedLoading=new Set(),raidCompletedErrors=new Set(),raidCompletedStale=false,raidCompletedRefreshBusy=false;
function resetCompletedRaids(){raidCompletedLimit=12;raidCompletedData=null;raidCompletedExpanded=null;raidCompletedGeneration++;raidCompletedPageBusy=false;raidCompletedDetails.clear();raidCompletedLoading.clear();raidCompletedErrors.clear();raidCompletedStale=false;raidCompletedRefreshBusy=false;$('raidCompletedState').textContent='';$('raidCompletedReload').hidden=true;$('raidCompletedList').replaceChildren();$('raidCompletedCount').textContent='';$('raidCompletedMore').hidden=true;$('raidCompletedPeriod').value='week'}
function rfCompletedStatusLabel(s){return {present:'Был',absent:'Пропустил',excused:'Уважительное отсутствие',not_in_roster:'Не входил в состав на дату рейда',unknown:'Исторический состав неизвестен'}[s]||'Исторический состав неизвестен'}
function rfCompletedCount(r,uid,status){const p=raidCompletedData?.completedStats?.[$('raidCompletedPeriod').value||'week'];if(r.eventPolicy?.attendanceCounted===false||!p||!r.raidTypeId||!['present','absent','excused'].includes(status))return null;return p.types?.[r.raidTypeId]?.[uid]?.[status]??0}
function rfCompletedStatus(r,uid,status){if(status==='optional'&&window.RFUniversalEvents)return window.RFUniversalEvents.label('optional','span','rf-completed-status rf-completed-optional');const n=el('span',undefined,'rf-completed-status rf-completed-'+status),count=rfCompletedCount(r,uid,status);rfResidualParts(n,[['ui',rfCompletedStatusLabel(status)],...(count===null?[]:[['raw',' · '+count]])]);return n}
function rfCompletedDetail(r){
 const card=el('div',undefined,'rf-completed-detail'),participants=r.participants||[],present=participants.map(p=>({...p,status:'present'})),absent=(r.attendance?.absent||[]).map(p=>({...p,status:'absent'})),excused=(r.attendance?.excused||[]).map(p=>({...p,status:'excused'})),order={present:0,absent:1,excused:2};
 card.append(rfResidualParts(el('p',undefined,'hint'),r.raidAt?[['ui','Дата рейда: '],['raw',raidDate(r.raidAt)],['ui',' МСК'],['ui',r.dateSource==='submission'?' (по отправке заявки)':' (по записи рейда)']]:[['ui','Дата рейда не указана.']]));
 window.RFUniversalEvents?.putBadge(card,r.eventPolicy);if(r.calendarOccurrence)card.append(rfResidualParts(el('p',undefined,'hint'),[['ui','По календарю: '],['raw',r.calendarOccurrence.name+' · '+raidDate(r.calendarOccurrence.occurrenceAt)],['ui',' МСК']]));if(r.registration)card.append(rfRaidRegistrationBlock(r.registration,false));
 if(r.bmBonus)card.append((window.RFLocale?.trackText||((x)=>x))(el('p','Бонус БМ включён. Ниже — реальные начисления.','hint')));
 card.append(rfResidualParts(el('p',undefined,'hint'),r.rosterSource==='unknown'?[['ui','Исторический состав неизвестен.']]:[['ui',r.rosterSource==='corrected'?'Исправленный состав: ':r.rosterSource==='attendance'?'Состав по подтверждённым отметкам присутствия: ':'Утверждённый состав: '],['raw',participants.length]]));
 const box=el('div',undefined,'raid-completed-roster'),mine=current?.userId,all=[...present,...absent,...excused].sort((a,b)=>Number(b.userId===mine)-Number(a.userId===mine)||order[a.status]-order[b.status]||String(a.nickname).localeCompare(String(b.nickname),'ru'));let total=0,unknown=0;
 for(const p of all){const row=el('div',undefined,'raid-completed-player rf-completed-player'+(p.userId===mine?' rf-completed-own rf-completed-'+p.status:'')),known=typeof p.amount==='number'&&Number.isFinite(p.amount);if(p.status==='present'){if(known)total+=p.amount;else unknown++}row.append(memberLink(p.nickname,p.userId),rfCompletedStatus(r,p.userId,p.status));if(p.status==='present')row.append(known?el('strong','+'+p.amount.toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP','raid-completed-credit'):(window.RFLocale?.trackText||((x)=>x))(el('strong','Нет записи о начислении','hint')));box.append(row)}
 if(all.length)card.append(box);if(participants.length&&unknown<participants.length)card.append(rfResidualParts(el('p',undefined,'muted'),[['ui',unknown?'Известно начислено: ':'Всего начислено: '],['raw',total.toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP'],...(unknown?[['ui',' · без сведений: '],['raw',unknown]]:[])]));
 if(r.eventPolicy?.attendanceCounted!==false&&!r.attendance?.snapshotKnown)card.append((window.RFLocale?.trackText||((x)=>x))(el('p','Без исторического состава пропуски не определяются.','hint')));
 card.append((window.RFLocale?.trackText||((x)=>x))(raidButton(['leader','officer'].includes(raidCompletedData?.role)?'Добавить выпавший Лут':'Выпавший лут',()=>window.RFOpenRaidLoot?.(r))));
 if(r.canCorrect)card.append((window.RFLocale?.trackText||((x)=>x))(raidButton(r.correctionPending?'Завершить исправление':'Исправить состав',()=>window.RFOpenRaidCorrection?.(r))));
  if(r.corrections?.length){const journal=el('details',undefined,'guild-card'),heading=rfResidualParts(el('summary'),[['ui','Журнал исправлений'],['raw',' ('+r.corrections.length+')']]);journal.append(heading);for(const q of r.corrections){const row=el('article',undefined,'guild-card');row.append(el('strong',q.actor+' · '+raidDate(q.at)+' МСК'),(window.RFLocale?.trackText||((x)=>x))(el('p',q.mode==='dkp'?'Посещаемость + DKP':'Только посещаемость','hint')),rfResidualParts(el('p'),[['ui','Причина: '],['raw',q.reason]]));if(q.completedBy&&q.completedBy!==q.actor)row.append(rfResidualParts(el('p',undefined,'hint'),[['ui','Завершил(а): '],['raw',q.completedBy]]));if(q.added.length)row.append(memberListLinks('Добавлены: ',q.added,'hint'));if(q.removed.length)row.append(memberListLinks('Убраны: ',q.removed,'hint'));for(const d of q.deltas||[])if(d.amount)row.append(el('p',d.nickname+' · '+(d.amount>0?'+':'')+d.amount.toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP','hint'));journal.append(row)}card.append(journal)}
 return card;
}
function rfCompletedScope(){const m=myGuild();return current&&m?{who:current,gid:m.guildId,role:m.role,gen:raidCompletedGeneration}:null}
function rfCompletedSame(n){const m=myGuild();return n&&n.who===current&&m?.guildId===n.gid&&m.role===n.role&&n.gen===raidCompletedGeneration}
function rfCompletedMarkStale(){raidCompletedStale=true;$('raidCompletedReload').hidden=false;message('История рейдов изменилась. Обновите список, чтобы увидеть актуальный состав и счётчики.',true,'raidCompletedState');drawCompletedRaids()}
$('raidCompletedReload').onclick=async()=>{if(!raidCompletedStale||raidCompletedRefreshBusy)return;const n=rfCompletedScope();if(!n)return;raidCompletedRefreshBusy=true;$('raidCompletedReload').disabled=true;try{await loadRaids(true)}finally{if(rfCompletedSame(n)){raidCompletedRefreshBusy=false;$('raidCompletedReload').disabled=false;message('Не удалось обновить историю. Повторите обновление.',true,'raidCompletedState')}}};
async function rfCompletedOpen(r){if(raidCompletedStale)return;if(raidCompletedExpanded===r.id){raidCompletedExpanded=null;drawCompletedRaids();return}raidCompletedExpanded=r.id;drawCompletedRaids();if(!raidCompletedData?.completedCompact||raidCompletedDetails.has(r.id)||raidCompletedLoading.has(r.id))return;
 const n=rfCompletedScope();if(!n)return;raidCompletedErrors.delete(r.id);raidCompletedLoading.add(r.id);drawCompletedRaids();try{const x=await api('raidCompletedDetail',{token:token(),guildId:n.gid,id:r.id,version:raidCompletedData.completedVersion});if(rfCompletedSame(n)&&x.guildId===n.gid&&x.role===n.role&&x.card?.id===r.id)raidCompletedDetails.set(r.id,x.card);else if(rfCompletedSame(n))raidCompletedErrors.add(r.id)}catch(e){if(rfCompletedSame(n)){raidCompletedErrors.add(r.id);if(e?.code==='RAID_CHANGED')rfCompletedMarkStale()}}finally{if(rfCompletedSame(n)){raidCompletedLoading.delete(r.id);drawCompletedRaids()}}
}
function drawCompletedRaids(){const x=raidCompletedData,list=$('raidCompletedList');list.replaceChildren();if(!x||!current||current.role==='guest')return;
 const rows=Array.isArray(x.completedRaids)?x.completedRaids:(x.submissions||[]).filter(r=>r.status==='approved').map(r=>({id:r.id,name:r.name,raidTypeId:r.raidTypeId,raidAt:r.submittedAt,dateSource:r.submittedAt?'submission':'unknown',rosterSource:'approved',bmBonus:r.bmBonus,participants:(r.approved||[]).map(p=>({...p,amount:null}))})),shown=x.completedCompact?rows:rows.slice(0,raidCompletedLimit),total=x.completedTotal??rows.length;
 rfResidualParts($('raidCompletedCount'),[['ui','Подтверждённых рейдов: '],['raw',total]]);$('raidCompletedMore').hidden=x.completedCompact?!x.completedNext:rows.length<=raidCompletedLimit;$('raidCompletedMore').disabled=raidCompletedPageBusy||raidCompletedStale;$('raidCompletedReload').hidden=!raidCompletedStale;$('raidCompletedReload').disabled=raidCompletedRefreshBusy;rfResidualParts($('raidCompletedMore'),[['ui','Показать ещё'],['raw',' ('+Math.max(0,total-shown.length)+')']]);
 for(const r of shown){const card=el('article',undefined,'guild-card rf-completed-card'),type=x.types?.find(t=>t.id===r.raidTypeId),status=r.myStatus||((r.participants||[]).some(p=>p.userId===current.userId)?'present':'unknown'),expanded=raidCompletedExpanded===r.id;
  card.dataset.raidCompletedId=r.id;card.append(iconTitle(r.name,type?.icon),rfResidualParts(el('p',undefined,'muted'),r.raidAt?[['raw',raidDate(r.raidAt)],['ui',' МСК']]:[['ui','Дата рейда не указана.']]));
  card.append(rfResidualParts(el('p',undefined,'hint'),[['ui','Утверждённый состав: '],['raw',r.presentCount??(r.participants||[]).length],...(r.eventPolicy?.attendanceCounted===false?[]:r.snapshotKnown===true?[['raw',' · '],['ui','Пропустили: '],['raw',r.absentCount],['raw',' · '],['ui','Уважительно: '],['raw',r.excusedCount]]:r.snapshotKnown===false?[['raw',' · '],['ui','Исторический состав неизвестен']]:[])]));
  window.RFUniversalEvents?.putBadge(card,r.eventPolicy);const mine=el('p',undefined,'rf-completed-mine rf-completed-'+status);mine.append(el('strong',current.nickname||'—'),rfCompletedStatus(r,current.userId,status));card.append(mine);const b=(window.RFLocale?.trackText||((x)=>x))(raidButton(expanded?'Свернуть':'Подробнее',()=>rfCompletedOpen(r)));b.setAttribute('aria-expanded',String(expanded));b.disabled=raidCompletedStale;card.append(b);list.append(card);
  if(expanded){const details=el('section',undefined,'guild-card rf-completed-expanded');const d=x.completedCompact?raidCompletedDetails.get(r.id):r;details.append(iconTitle(r.name,type?.icon));if(d)details.append(rfCompletedDetail(d));else details.append((window.RFLocale?.trackText||((x)=>x))(el('p',raidCompletedErrors.has(r.id)?'Не удалось загрузить состав. Откройте карточку снова.':'Загрузка состава…','hint')));list.append(details)}
 }
 if(!rows.length)list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Подтверждённых рейдов пока нет.','hint')));
}
function renderCompletedRaids(x){raidCompletedGeneration++;raidCompletedData=x;raidCompletedLimit=12;raidCompletedExpanded=null;raidCompletedPageBusy=false;raidCompletedDetails.clear();raidCompletedLoading.clear();raidCompletedErrors.clear();raidCompletedStale=false;raidCompletedRefreshBusy=false;$('raidCompletedState').textContent='';$('raidCompletedReload').hidden=true;drawCompletedRaids()}
$('raidCompletedPeriod').onchange=drawCompletedRaids;
$('raidCompletedMore').onclick=async()=>{if(!raidCompletedData?.completedCompact){raidCompletedLimit+=12;drawCompletedRaids();return}if(raidCompletedStale||raidCompletedPageBusy||!raidCompletedData.completedNext)return;const n=rfCompletedScope(),cursor=raidCompletedData.completedNext;if(!n)return;raidCompletedPageBusy=true;drawCompletedRaids();try{const x=await api('raidCompletedPage',{token:token(),guildId:n.gid,cursor,version:raidCompletedData.completedVersion});if(!rfCompletedSame(n)||x.guildId!==n.gid||x.role!==n.role)return;const old=new Set(raidCompletedData.completedRaids.map(r=>r.id));raidCompletedData.completedRaids.push(...x.completedRaids.filter(r=>!old.has(r.id)));raidCompletedData.completedNext=x.completedNext;raidCompletedData.completedTotal=x.completedTotal;raidCompletedData.completedStats=x.completedStats;raidCompletedData.completedVersion=x.completedVersion}catch(e){if(rfCompletedSame(n)){if(e?.code==='RAID_CHANGED')rfCompletedMarkStale();else message('Не удалось загрузить историю. Проверьте доступ.',true,'raidCompletedState')}}finally{if(rfCompletedSame(n)){raidCompletedPageBusy=false;drawCompletedRaids()}}};

function renderRaids(x){
 raidData=x;window.RFApprovalLootSync?.(x);raidCacheAt=Date.now();$('raidContent').hidden=false;$('dkpLedgerPanel').hidden=false;$('raidBalance').textContent=Number(x.balance||0).toLocaleString('ru-RU');
 const selectedType=$('raidSelect').value;$('raidSelect').replaceChildren();const catalog=$('raidCatalog'),readOnly=$('raidCatalogReadRows');rfInlineBefore('raidCatalogForm');catalog.replaceChildren();readOnly.replaceChildren();const canReview=['leader','officer'].includes(x.role),bulkRaids=[];$('raidCatalogManage').hidden=!canReview;
 for(const t of x.types||[]){
  if(t.status==='active'){const label=t.name+' · '+t.dkp+' DKP'+(t.bmBonus?' + БМ-бонус':''),o=window.RFUniversalEvents?.option(t,label)||el('option',label);o.value=t.id;$('raidSelect').append(o);const card=el('article',undefined,'guild-card raid-catalog-compact');card.append(iconTitle(t.name,t.icon),el('strong',Number(t.dkp).toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP','raid-catalog-cost'));window.RFUniversalEvents?.putBadge(card,t.eventPolicy,true);if(t.bmBonus)card.append((window.RFLocale?.trackText||((x)=>x))(el('small','+ БМ-бонус','hint')));readOnly.append(card)}
  const c=el('article',undefined,'guild-card'),actions=el('div',undefined,'guild-actions');c.append(iconTitle(t.name+' · '+t.dkp+' DKP'+(t.bmBonus?' + БМ-бонус':'')+(t.status==='archived'?' · архив':'') ,t.icon));
  window.RFUniversalEvents?.putBadge(c,t.eventPolicy,true);if(canReview){const b=rfCatalogActionIcon((window.RFLocale?.trackText||((x)=>x))(raidButton('Редактировать',async ()=>{if(!raidBusy)(await rfInlineOpen('raidCatalogForm',t.id,c,catalog,()=>raidCatalogEdit(t)))})),'Редактировать','Редактировать «'+t.name+'»');rfInlineRow(c,t.id,b);actions.append(b)}
  if(x.role==='leader'){const label=t.status==='active'?'Архивировать':'Восстановить';actions.append(rfCatalogActionIcon(raidButton(label,()=>raidMutation('raidTypeStatus',{id:t.id,status:t.status==='active'?'archived':'active'},'Каталог обновлён.')),label,label+' «'+t.name+'»'));}
  if(x.role==='leader'&&typeof t.canDelete==='boolean'){
   const remove=(window.RFLocale?.trackText||((x)=>x))(raidButton('Удалить',async ()=>{if(raidBusy||raidData?.role!=='leader'||!t.canDelete)return;const confirm=(await window.RFDialog.input(window.RFDialog.t('Удалить шаблон из каталога? Все прежние заявки, рейды и начисленные DKP сохранятся; ожидающие проверки заявки можно обработать. Восстановить шаблон нельзя. Введите точное название: ')+t.name));if(confirm!==t.name)return;raidMutation('raidTypeDelete',{id:t.id,confirm},'Шаблон рейда удалён.',()=>{if(raidEditing===t.id)resetRaidCatalog()})}));remove.disabled=!t.canDelete;actions.append(rfCatalogActionIcon(remove,'Удалить','Удалить шаблон «'+t.name+'» (история и DKP сохранятся)'));
   if(t.canDelete)bulkRaids.push({id:t.id,node:c,name:t.name,run:()=>{const live=raidData?.types?.find(y=>y.id===t.id);return live?.canDelete&&live.name===t.name?raidMutation('raidTypeDelete',{id:t.id,confirm:t.name},'Шаблон рейда удалён.',()=>{if(raidEditing===t.id)resetRaidCatalog()}):false}});
   if(t.hasHistory)c.append(el('p','История рейда и начислений сохранится при удалении шаблона.'+(t.pendingCount?' Ожидают проверки: '+t.pendingCount+'.':''),'hint'));
  }
  c.append(actions);catalog.append(c);
 }
 rfBulkMount(catalog,'raid-catalog',bulkRaids,{allowed:()=>raidData?.role==='leader',typed:true,warning:'Шаблоны удалить необратимо. История заявок, рейдов и начислений DKP останется.',report:(s)=>{$('manageRaidState').textContent=s}});
 if(!(x.types||[]).some(t=>t.status==='active'))readOnly.append((window.RFLocale?.trackText||((x)=>x))(el('p','Активных рейдов пока нет.','hint')));if(!(x.types||[]).length)catalog.append((window.RFLocale?.trackText||((x)=>x))(el('p','Каталог пока пуст. Глава или офицер могут создать рейд.','muted')));
 if((x.types||[]).some(t=>t.id===selectedType&&t.status==='active'))$('raidSelect').value=selectedType;drawRaidIcon();
 $('raidCatalogForm').hidden=!canReview;if(!canReview)raidEditing=null;
 if(!raidEditing){const s=rfInlineEditors.get('raidCatalogForm');if(!s||!canReview||!rfInlineDirty(s))resetRaidCatalog()}else rfInlineAfter('raidCatalogForm',catalog);
 drawRaidRoster();drawRaidReportMode();const hasActive=(x.types||[]).some(t=>t.status==='active');$('raidSelect').disabled=!hasActive;$('raidSubmit').disabled=raidOCRBusy||raidBusy||!hasActive||!!window.RFFreeze?.blocked('raid');
 const list=$('raidRequests');list.replaceChildren();
 const nonapproved=(x.submissions||[]).filter(r=>r.status!=='approved');for(const r of nonapproved){
  const c=el('article',undefined,'guild-card'),status={pending:'Ожидает проверки',processing:'Начисляется',approved:'Подтверждён',rejected:'Отклонён',withdrawn:'Отозван'}[r.status]||r.status;
  c.dataset.reviewId=String(r.id);c.append(iconTitle(r.name+' · '+r.dkp+' DKP'+(r.bmBonus?' + БМ-бонус':'')+' · '+status,x.types?.find(t=>t.id===r.raidTypeId)?.icon),rfResidualParts(el('p',undefined,'muted'),[['ui','Отправил(а): '],['raw',r.submittedBy+' · '+raidDate(r.submittedAt)],['ui',' МСК']]));
  if(r.calendarOccurrence)c.append(rfResidualParts(el('p',undefined,'hint'),[['ui','По календарю: '],['raw',r.calendarOccurrence.name+' · '+raidDate(r.calendarOccurrence.occurrenceAt)],['ui',' МСК']]));if(r.registration)c.append(rfRaidRegistrationBlock(r.registration,true));
   if(r.reviewedBy)c.append(rfResidualParts(el('p',undefined,'hint'),[['ui','Проверил(а): '],['raw',r.reviewedBy+' · '+raidDate(r.reviewedAt)],['ui',' МСК']]));
  const originalListed=['approved','processing'].includes(r.status)?r.approved:r.members;
  const lockedMembers=r.approvalLootLocked&&Array.isArray(r.approvalMemberIds)?new Map([...(x.members||[]),...(r.members||[]),...(r.approved||[])].map(m=>[m.userId,m])):null;
  const listed=lockedMembers?r.approvalMemberIds.map(id=>lockedMembers.get(id)||{userId:id,nickname:'—'}):originalListed;
  c.append(memberListLinks('Состав ('+listed.length+'): ',listed,'guild-description'));
  window.RFUniversalEvents?.putBadge(c,r.eventPolicy);if(r.bmBonus){const amounts=new Map((r.awards||[]).map(a=>[a.userId,a.amount]));c.append(el('p',(r.correctedRoster?'DKP после исправления: ':'DKP по БМ на момент отправки: ')+listed.map(m=>m.nickname+' '+(r.correctedRoster&&amounts.get(m.userId)==null?'нет записи':Number(amounts.get(m.userId)??r.dkp).toLocaleString('ru-RU',{maximumFractionDigits:2}))).join(' · '),'hint'))}const actions=el('div',undefined,'guild-actions'),photos=el('div',undefined,'raid-previews');
  const self=r.submittedById===current?.userId;
  let approve=null,reject=null;
  if(canReview&&['pending','processing'].includes(r.status)){
   const selection=new Set(r.approvalLootLocked&&Array.isArray(r.approvalMemberIds)?r.approvalMemberIds:listed.map(m=>m.userId));const roster=el('div',undefined,'raid-roster'),label=el('p','Итоговый состав: '+selection.size,'hint');window.RFLocale?.bindFormat?.(label,'rosterTotal',[selection.size]);
   if(r.status==='pending'&&!r.approvalLootLocked){raidRoster(roster,x.members,selection,()=>{if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(label,'rosterTotal',[selection.size]);else label.textContent='Итоговый состав: '+selection.size});c.append(label,roster)}else if(r.approvalLootLocked)c.append(label);
   approve=(window.RFLocale?.trackText||((x)=>x))(raidButton(r.status==='processing'?'Завершить начисление':'Подтвердить и начислить',async ()=>(await raidDecision(r,selection))));
   if(r.dkp===0&&window.RFUniversalEvents){const k=r.status==='processing'?'zeroFinish':'zeroConfirm';approve.dataset.ueText=k;approve.textContent=window.RFUniversalEvents.text(k)}approve.disabled=r.status==='pending'&&!r.approvalLootLocked&&!self&&r.hasScreenshot;
   actions.append(approve);
   const lootButton=raidButton('Добавить выпавший Лут',()=>window.RFOpenRaidLoot?.(r));lootButton.dataset.approvalLootRaid=String(r.id);window.RFBindApprovalLootButton?.(lootButton,r);actions.append(lootButton);
   if(r.status==='pending'&&!r.approvalLootLocked){reject=(window.RFLocale?.trackText||((x)=>x))(raidButton('Отклонить',async ()=>{if((await window.RFDialog.ask(window.RFDialog.t('Отклонить заявку на рейд? DKP не начислится.'))))raidMutation('raidDecide',{id:r.id,decision:'reject'},'Заявка отклонена.')}));actions.append(reject)}
   if(r.status==='pending'&&!r.approvalLootLocked&&!self&&r.hasScreenshot)c.append((window.RFLocale?.trackText||((x)=>x))(el('p','Для подтверждения откройте все скриншоты.','hint')));
  }
  if(r.hasScreenshot&&(canReview||self)){
   const open=raidButton(window.RFLocale?.format('viewScreenshots',[r.screenshotCount])??('Посмотреть снимки: '+r.screenshotCount),async()=>{
    open.disabled=true;photos.replaceChildren((window.RFLocale?.trackText||((x)=>x))(el('p','Загрузка…','muted')));let loaded=0;const who=current;
    try{photos.replaceChildren();for(let i=0;i<r.screenshotCount;i++){const a=await api('raidImage',{token:token(),id:r.id,index:i});if(who!==current)return;const im=el('img');im.alt='Скриншот '+(i+1);im.src='data:image/jpeg;base64,'+a.image;im.onclick=()=>openZoom(im.src);photos.append(im);loaded++}if(approve&&loaded===r.screenshotCount)approve.disabled=false}
    catch(e){if(who===current){photos.append(el('p',raidError(e),'message error'));open.disabled=false}}
   });window.RFLocale?.bindFormat?.(open,'viewScreenshots',[r.screenshotCount]);actions.append(open);
  }
  if(self&&r.status==='pending'&&!r.approvalLootLocked)actions.append((window.RFLocale?.trackText||((x)=>x))(raidButton('Отозвать',()=>raidMutation('raidWithdraw',{id:r.id},'Заявка отозвана.'))));
  c.append(photos,actions);list.append(c);
 }
 if(!nonapproved.length)list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет заявок и неподтверждённых рейдов.','muted')));renderCompletedRaids(x);
 const ledger=$('raidLedger');ledger.replaceChildren();for(const a of x.ledger||[]){const c=el('article',undefined,'guild-card');c.append(el('strong',(a.amount>=0?'+':'')+a.amount+' DKP · '+a.reason),el('p',raidDate(a.at)+' МСК','muted'));ledger.append(c)}if(!(x.ledger||[]).length)ledger.append((window.RFLocale?.trackText||((x)=>x))(el('p','Начислений пока нет.','muted')));
}
function loadRaids(force=true){
 const membership=myGuild();if(!current||current.role==='guest'||!membership||raidBusy)return;if(raidReadActive)return raidReadPromise;if(!force&&raidData&&Date.now()-raidCacheAt<(activeDashboardTab==='dkp'?300000:180000))return;const who=current,gid=membership.guildId,role=membership.role,rev=++raidVersion,epoch=raidDkpEpoch;const sameScope=()=>who===current&&myGuild()?.guildId===gid&&myGuild()?.role===role;raidReadActive=rev;let stale=false;(window.RFLocale?window.RFLocale.setText($('raidState'),'Загрузка рейдов…'):$('raidState').textContent='Загрузка рейдов…');(window.RFLocale?window.RFLocale.setText($('dkpRaidState'),'Загрузка начислений…'):$('dkpRaidState').textContent='Загрузка начислений…');(window.RFLocale?window.RFLocale.setText($('manageRaidState'),'Загрузка рейдов…'):$('manageRaidState').textContent='Загрузка рейдов…');
 raidReadPromise=(async()=>{try{const x=await api('raidList',{token:token(),compactCompleted:1});if(sameScope()&&rev===raidVersion){if(epoch!==raidDkpEpoch){stale=true}else{renderRaids(x);$('raidState').textContent='';$('dkpRaidState').textContent='';$('manageRaidState').textContent=''}}}
 catch(e){if(sameScope()&&rev===raidVersion){if(!raidData||['NO_GUILD','FORBIDDEN','EXPIRED'].includes(e?.code)){clearRaid()}$('raidState').textContent=raidError(e);$('dkpRaidState').textContent=raidError(e);$('manageRaidState').textContent=raidError(e)}}finally{if(raidReadActive===rev){raidReadActive=0;raidReadPromise=null;if(stale&&raidReadVisible())setTimeout(()=>{if(sameScope()&&raidReadVisible())loadRaids(false)},0)}}})();return raidReadPromise;
}
async function raidMutation(action,payload,success,after){
 if(raidBusy||!current||!raidData)return false;const who=current,rev=++raidVersion;raidBusy=true;$('raidSubmit').disabled=true;(window.RFLocale?window.RFLocale.setText($('raidState'),'Сохраняем…'):$('raidState').textContent='Сохраняем…');(window.RFLocale?window.RFLocale.setText($('manageRaidState'),'Сохраняем…'):$('manageRaidState').textContent='Сохраняем…');
 try{const x=await api(action,{...payload,token:token(),compactCompleted:1});if(who!==current||rev!==raidVersion)return false;raidBusy=false;after?.();renderRaids(x);if(action==='raidDecide'&&payload.decision==='approve')window.RFHomeDkpChanged?.();if(['raidSubmit','raidDecide','raidWithdraw','raidTypeSave','raidTypeStatus','raidTypeDelete'].includes(action))window.RFCalendarRaidChanged?.();$('raidState').textContent=success;$('manageRaidState').textContent=success;return true}
 catch(e){if(who===current&&rev===raidVersion){$('raidState').textContent=raidError(e);$('manageRaidState').textContent=raidError(e);if(action==='raidDecide'&&e.code==='RAID_NEAR_DUPLICATE'&&(await window.RFDialog.ask(window.RFDialog.t(raidErrors.RAID_NEAR_DUPLICATE)+window.RFDialog.t(' Это действительно отдельный рейд?')))){raidBusy=false;return raidMutation(action,{...payload,distinct:true},success,after)}}return false}
 finally{raidBusy=false;if(who===current&&rev===raidVersion)$('raidSubmit').disabled=raidOCRBusy||!(raidData?.types||[]).some(t=>t.status==='active')||!!window.RFFreeze?.blocked('raid')}
}
async function raidDecision(r,selection){
 if(!selection.size){$('raidState').textContent=raidErrors.INVALID_ROSTER;return}
 const who=current,gid=myGuild()?.guildId,role=myGuild()?.role,loot=window.RFApprovalLootItemIds?.(r),copy=Array.isArray(loot)?[...loot]:null;
 const awards=new Map((r.bonusRoster||r.awards||[]).map(a=>[a.userId,a.amount])),total=[...selection].reduce((sum,id)=>sum+Number(awards.get(id)??r.dkp),0);
 const question=r.dkp===0?(window.RFUniversalEvents?.text('zeroQuestion')||'Подтвердить фактический состав без начисления DKP?')+' ('+selection.size+')':r.bmBonus?window.RFDialog.t('Начислить ')+selection.size+window.RFDialog.t(' участникам базовые ')+r.dkp+window.RFDialog.t(' DKP + индивидуальный БМ-бонус? Всего ')+total.toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP.':window.RFDialog.t('Начислить ')+r.dkp+window.RFDialog.t(' DKP каждому из ')+selection.size+window.RFDialog.t(' участников?');
 const suffix=copy?.length?' '+window.RFDialog.t('Выпавший лут, шт.: ')+copy.length+'.':'';
 if(!(await window.RFDialog.ask(question+suffix)))return;if(who!==current||gid!==myGuild()?.guildId||role!==myGuild()?.role)return;
 const live=raidData?.submissions?.find(q=>q.id===r.id);if(!live||!['pending','processing'].includes(live.status))return;
 const latest=window.RFApprovalLootItemIds?.(live);if(JSON.stringify(latest??null)!==JSON.stringify(copy)||live.approvalLootLocked&&Array.isArray(live.approvalMemberIds)&&JSON.stringify([...selection].sort())!==JSON.stringify([...live.approvalMemberIds].sort())){message('Список лута изменился. Проверьте его и повторите подтверждение.',true,'raidState');return}
 return raidMutation('raidDecide',{id:r.id,decision:'approve',members:[...selection],...(copy?{lootItemIds:copy}:{})},r.dkp===0?(window.RFUniversalEvents?.text(copy?.length?'zeroLootSaved':'zeroSaved')||'Мероприятие подтверждено без начисления DKP.'):copy?.length?'Рейд подтверждён, DKP начислено, лут добавлен.':'Рейд подтверждён, DKP начислено.')
}
function drawRaidCalendarOccurrences(){const select=$('raidCalendarOccurrence'),prior=select.value,type=$('raidSelect').value,sameType=select.dataset.raidType===type,touched=sameType&&select.dataset.touched==='1';select.dataset.raidType=type;if(!sameType)delete select.dataset.touched;select.replaceChildren();const blank=(window.RFLocale?.trackText||((x)=>x))(el('option','Вне расписания / без привязки'));blank.value='';select.append(blank);const candidates=[];for(const q of raidData?.calendarOccurrences||[]){if(q.raidTypeId!==type)continue;const o=el('option',q.name+' · '+raidDate(q.occurrenceAt)+' МСК');o.value=JSON.stringify({scheduleId:q.scheduleId,occurrenceAt:q.occurrenceAt,revision:q.revision});select.append(o);if(Date.now()-q.occurrenceAt>=0&&Date.now()-q.occurrenceAt<=6*3600000)candidates.push(o.value)}if(sameType&&prior&&[...select.options].some(o=>o.value===prior))select.value=prior;else if(!touched&&candidates.length===1)select.value=candidates[0];paintRaidUploadComparison()}
$('raidCalendarOccurrence').onchange=()=>{$('raidCalendarOccurrence').dataset.touched='1';paintRaidUploadComparison()};
window.RFOpenCalendarReport=async q=>{const who=current,gid=myGuild()?.guildId;switchDashboardTab('raids');await loadRaids(true);if(who!==current||gid!==myGuild()?.guildId)return;const sel=$('raidSelect');if(![...sel.options].some(o=>o.value===q.raidTypeId))return;sel.value=q.raidTypeId;drawRaidIcon();const cal=$('raidCalendarOccurrence'),value=JSON.stringify({scheduleId:q.scheduleId,occurrenceAt:q.occurrenceAt,revision:q.revision});if([...cal.options].some(o=>o.value===value)){cal.value=value;cal.dataset.touched='1';paintRaidUploadComparison();$('raidForm').scrollIntoView?.({behavior:'smooth',block:'start'})}};
function drawRaidIcon(){drawRaidCalendarOccurrences();const img=$('raidSelectedIcon'),icon=raidData?.types?.find(t=>t.id===$('raidSelect').value)?.icon;img.hidden=!iconValid(icon);rfSetIconSource(img,icon)}
$('raidSelect').onchange=drawRaidIcon;
$('manageRaidRefresh').onclick=()=>loadRaids();$('dkpLedgerRefresh').onclick=()=>loadRaids();$('raidRefresh').onclick=loadRaids;
$('raidFiles').onchange=selectRaidFiles;
$('raidManualReport').onchange=()=>{if($('raidManualReport').checked){clearRaidFilesExceptInput();$('raidFiles').value=''}drawRaidReportMode()};$('raidUseSignups').onclick=()=>{const q=raidCalendarChoice();if(!$('raidManualReport').checked||!q)return;raidManualSelection.clear();for(const m of q.registration?.yes||[])raidManualSelection.set(m.userId,true);drawRaidRoster()};
$('raidSkipOCR').onclick=()=>{window.RFOCR?.cancelRegions();raidGen++;raidOCRBusy=false;$('raidSkipOCR').hidden=true;$('raidSubmit').disabled=!!window.RFFreeze?.blocked('raid');(window.RFLocale?window.RFLocale.setText($('raidOcrState'),'Распознавание пропущено. Проверьте и отметьте участников вручную.'):$('raidOcrState').textContent='Распознавание пропущено. Проверьте и отметьте участников вручную.')};
$('raidMatch').onclick=matchRaid;
$('raidTypeCancel').onclick=resetRaidCatalog;
$('raidCatalogForm').onsubmit=e=>{e.preventDefault();if(!['leader','officer'].includes(raidData?.role))return;const p={name:$('raidName').value,dkp:Number($('raidCost').value),bmBonus:$('raidBmBonus').checked,...window.RFUniversalEvents?.payload(raidData?.role)};if(raidEditing)p.id=raidEditing;if(raidData?.role==='leader'){const ic=iconPayload('raidIcon');if(!ic)return;Object.assign(p,ic)}raidMutation('raidTypeSave',p,'Каталог обновлён.',resetRaidCatalog)};
$('raidForm').onsubmit=async e=>{
 e.preventDefault();if(window.RFFreeze?.blocked('raid'))return;const manual=$('raidManualReport').checked&&['leader','officer'].includes(raidData?.role);if(!raidBusy&&!raidOCRBusy)matchRaid();if(manual&&!raidCalendarChoice()){message('Для ручного отчёта выберите прошедшее мероприятие из календаря.',true,'raidState');return}if(raidBusy||raidOCRBusy||!manual&&!raidFiles.length||!raidSelected.size||!$('raidSelect').value){(window.RFLocale?window.RFLocale.setText($('raidState'),'Выберите рейд, снимки и участников.'):$('raidState').textContent='Выберите рейд, снимки и участников.');return}
 const who=current,gen=raidGen,raidTypeId=$('raidSelect').value,members=[...raidSelected],screenshots=[],calendarOccurrence=$('raidCalendarOccurrence').value?JSON.parse($('raidCalendarOccurrence').value):null,ocrMembers=raidOcrMemberIds();raidBusy=true;$('raidSubmit').disabled=true;
 try{for(let i=0;i<raidFiles.length;i++){if(who!==current||gen!==raidGen)return;rfResidualParts($('raidState'),[['ui','Подготовка снимка '],['raw',i+1],['ui',' из '],['raw',raidFiles.length+'…']]);screenshots.push(await window.RFOCR.compress(raidFiles[i]))}if(who!==current||gen!==raidGen)return;raidBusy=false;await raidMutation('raidSubmit',{raidTypeId,members,screenshots,...(calendarOccurrence?{calendarOccurrence}:{}),...(manual?{manual:true,confirmManual:true}:raidOcrAttempted?{ocrMembers}:{})},manual?(raidData?.types?.find(t=>t.id===raidTypeId)?.dkp===0?(window.RFUniversalEvents?.text('zeroManual')||'Ручной отчёт создан. Подтвердите фактический состав.'):'Ручной отчёт создан. Подтвердите состав для начисления DKP.'):'Заявка отправлена на проверку.',clearRaidFiles)}
 catch(e){if(who===current&&gen===raidGen)(window.RFLocale?window.RFLocale.setText($('raidState'),'Не удалось подготовить снимки. Попробуйте ещё раз.'):$('raidState').textContent='Не удалось подготовить снимки. Попробуйте ещё раз.')}
 finally{raidBusy=false;if(who===current)$('raidSubmit').disabled=raidOCRBusy||!!window.RFFreeze?.blocked('raid')}
};

function showDashboard(user,restore=false){try{window.RFActionFeedback?.clear()}catch{}rfHeaderAvatarReset();profileDataOwner=null;window.RFRecruitmentRender?.(null);taskGuildKey=null;taskGuildReady=false;activeDashboardTab=null;lootChoice='auctions';manageChoice='people';characterChoice='overview';guildData=null;clearHome();showGuildIcon(null);catalogClear();$('auctionsTab').hidden=user.role==='guest';
 const requested=restore?getStorage(sessionStorage,DASH_TAB_KEY):null;
 const legacyCharacterSubview=['equipment','design'].includes(requested)||['#characterEquipmentPane','#characterEquipmentTab','#equipment','#characterDesignPane','#characterDesignTab','#design'].includes(location.hash);
 current=user;if(user.loginNickname&&getStorage(localStorage,NICK_KEY))putStorage(localStorage,NICK_KEY,user.loginNickname);const loginHint=$('ownLoginHandleHint');loginHint.hidden=!user.loginNickname||String(user.nickname||'').normalize('NFKC').toLowerCase()===user.loginNickname;rfResidualParts(loginHint,[['ui','Логин для входа (не изменён): '],['raw',user.loginNickname||'']]);queueMicrotask(()=>{window.RFCharactersRender?.(user);window.RFEmailAuth?.identity(user)});window.RFLocale?.setAccount(user);$('sessionLoading').hidden=true;$('auth').hidden=true;$('dashboard').hidden=false;
 const guest=user.role==='guest';(window.RFLocale?window.RFLocale.setText($('portalTitle'),'ГИЛЬДЕЙСКИЙ ПОРТАЛ'):$('portalTitle').textContent='ГИЛЬДЕЙСКИЙ ПОРТАЛ');(window.RFLocale?window.RFLocale.setText($('portalSubtitle'),'Твоя гильдия. Твой путь.'):$('portalSubtitle').textContent='Твоя гильдия. Твой путь.');setManagementRole(null);clearAdmin();clearRaid();$('adminTab').hidden=user.role!=='admin';
 (window.RFLocale?window.RFLocale.setText($('roleLabel'),guest?'ГОСТЬ':user.role==='admin'?'АДМИНИСТРАТОР':'ИГРОК'):$('roleLabel').textContent=guest?'ГОСТЬ':user.role==='admin'?'АДМИНИСТРАТОР':'ИГРОК');
 if(window.RFLocale){if(guest)window.RFLocale.setText($('welcome'),'Гостевой просмотр');else window.RFLocale.setParts($('welcome'),'Добро пожаловать',', '+user.nickname)}else $('welcome').textContent=guest?'Гостевой просмотр':'Добро пожаловать, '+user.nickname;
 (window.RFLocale?window.RFLocale.setText($('roleMessage'),guest?'Доступен только просмотр. Для участия в гильдии создайте аккаунт.':user.role==='admin'?'Вы вошли как администратор сайта. Доступ подтверждён сервером.':'Вы вошли в личный кабинет.'):$('roleMessage').textContent=guest?'Доступен только просмотр. Для участия в гильдии создайте аккаунт.':user.role==='admin'?'Вы вошли как администратор сайта. Доступ подтверждён сервером.':'Вы вошли в личный кабинет.');
 const logoutLabel=guest?'Вернуться ко входу':'Выйти из аккаунта';$('logout').title=logoutLabel;$('logout').setAttribute('aria-label',logoutLabel);
 message('',false,'dashboardMessage');
 const guildLoad=loadGuilds();
 $('homeTab').hidden=guest;$('characterTab').hidden=guest;syncTaskNavigation(null);rfResidualParts($('homeNickname'),[['raw',user.nickname||'—']]);clearProfileFiles();
 const selected=guest?'guild':legacyCharacterSubview?'character':['home','character','guild','community'].includes(requested)||requested==='admin'&&user.role==='admin'?requested:'home';
 switchDashboardTab(selected);const navAtRestore=navRevision;
 if(!guest){loadProfile();if(selected==='admin')loadAdmin();if(!legacyCharacterSubview&&(requested==='manage'||guildTaskPages.has(requested)))guildLoad.then(()=>{if(current===user&&navRevision===navAtRestore){if(requested==='manage'&&managementRole){switchDashboardTab('manage');loadKicks()}else if(guildTaskPages.has(requested)&&myGuild()){switchDashboardTab(requested);if(['raids','dkp'].includes(requested))loadRaids(false)}}})}

}
function setBusy(form,value){busy=value;for(const b of form.querySelectorAll('button[type="submit"]'))b.disabled=value}
function failure(e){return errors[e&&e.code]||errors.NETWORK}
function err(code){const e=new Error(code);e.code=code;return e}
// Only share concurrent, identical read requests. No completed response or token is persisted.
const RF_READ_INFLIGHT=new Map();let rfReadEpoch=0;
const RF_READ_ACTIONS=new Set(['emailAuthStatus','guildEpgpList','guildEpgpPreview','guildCouncilGet','accountCharactersList','socialGet','socialSearch','siteAdsGet','guildCardArtGet','guildBrandingGet','allianceList','guildDmInbox','guildDmThread','guildTeamList','guildWarehouseList','guildInventoryLayoutGet','guildRecruitmentGet','guildRecruitmentManage','guildToolList','guildGameConfigGet','health','guildList','guildCatalog','memberDirectory','memberHistory','personalThemeGet','siteThemeGet','guildRanking','guildAbsenceList','guildDirectAwardList','guildContactList','guildScheduleList','profileGet','profileReviewList','profileReviewImage','kickList','raidList','raidCompletedPage','raidCompletedDetail','raidAttendanceHistory','raidImage','raidLootList','guildDkpSummary','auctionList','diceList','guildElectionList','guildNotificationList','adminList','adminLogList','gameReferenceList','characterStatCatalog','characterStatHistory']);
// Apps Script serializes requests by a shared lock. Keep one authenticated request in flight per tab;
// writes and interactive lists jump ahead of queued background reads. Never replay a mutation.
const rfTransportQueue=[];let rfTransportActive=false;
const RF_FOREGROUND_READS=new Set(['emailAuthStatus','guildEpgpList','guildEpgpPreview','guildCouncilGet','accountCharactersList','adminList','socialGet','socialSearch','guildList','guildCatalog','guildContactList','profileGet','profileReviewList','profileReviewImage','kickList','guildDkpSummary','raidImage','raidList','raidCompletedPage','raidCompletedDetail','raidAttendanceHistory','raidLootList','characterStatCatalog','characterStatHistory']);
const RF_PAUSED_READS=new Set(['profileReviewList','kickList','guildAbsenceList','guildNotificationList','auctionList','diceList','guildElectionList','guildDkpSummary']);
let rfPauseIdentity=null;const rfReadPause=new Map();
function rfResetReadPause(){if(rfPauseIdentity!==current){rfPauseIdentity=current;rfReadPause.clear()}}
function rfTransport(action,payload,read){
 // Public health/theme, login and initial session checks do not share the authenticated dashboard queue.
 if(!payload.token||!current||action==='session')return apiRaw(action,payload);
 const priority=read?(RF_FOREGROUND_READS.has(action)&&!(action==='profileReviewList'&&payload.countOnly)?1:2):0;
 return new Promise((resolve,reject)=>{rfTransportQueue.push({action,payload,read,who:current,priority,resolve,reject});rfPumpTransport()});
}
// The queue stays single-flight. Visible work moves ahead of unrelated background polls at dequeue time.
function rfQueuedPriority(j){
 if(!j.read)return 0;
 if(j.action==='guildCatalog'&&!catalogData&&activeDashboardTab==='character')return .5;
 if(!document.hidden){
  const settings=activeDashboardTab==='manage'&&manageChoice==='settings';
  if(j.action==='guildAbsenceList'&&(activeDashboardTab==='raids'||activeDashboardTab==='manage'&&manageChoice==='raids'))return .75;
  if(settings&&['guildGameConfigGet','guildInventoryLayoutGet','guildToolList','guildCardArtGet','guildBrandingGet'].includes(j.action))return 1;
  if(activeDashboardTab==='guild'&&j.action==='memberDirectory')return 1;
  if(j.action==='guildScheduleList'&&(activeDashboardTab==='home'&&j.payload.view==='home'||activeDashboardTab==='manage'&&manageChoice==='raids'&&j.payload.view==='manage'))return .75;
  if(j.action==='guildTeamList'&&activeDashboardTab==='home')return .5;
 }
 return j.priority;
}
function rfPumpTransport(){
 if(rfTransportActive)return;
 while(rfTransportQueue.length){
  const priority=rfQueuedPriority;let at=0;for(let i=1;i<rfTransportQueue.length;i++)if(priority(rfTransportQueue[i])<priority(rfTransportQueue[at]))at=i;
  const j=rfTransportQueue.splice(at,1)[0];if(j.who!==current){j.reject(err('EXPIRED'));continue}
  rfResetReadPause();if(j.read&&RF_PAUSED_READS.has(j.action)&&(rfReadPause.get(j.action)||0)>Date.now()){j.reject(err('SERVER_BUSY'));continue}
  rfTransportActive=true;
  apiRaw(j.action,j.payload).then(j.resolve,e=>{
   if(j.read&&e?.code==='RATE'){if(j.who===current&&RF_PAUSED_READS.has(j.action))rfReadPause.set(j.action,Date.now()+45000);j.reject(err('SERVER_BUSY'))}else j.reject(e);
  }).finally(()=>{rfTransportActive=false;rfPumpTransport()});return;
 }
}

async function api(action,payload={}){
 if(!RF_READ_ACTIONS.has(action)){rfReadEpoch++;const who=current,weeklyWriteGuild=myGuild()?.guildId;let result,feedback;try{feedback=window.RFActionFeedback?.begin(action,payload,who)}catch{}
  try{result=await rfTransport(action,payload,false)}catch(e){try{window.RFActionFeedback?.reject(feedback,e)}catch{}throw e}
  try{window.RFActionFeedback?.complete(feedback,result)}catch{}try{if(who===current&&weeklyWriteGuild&&weeklyWriteGuild===myGuild()?.guildId&&(['raidDecide','profileDecide','profileSubmit'].includes(action)))window.RFWeeklyChanged?.(action,payload,result)}catch{}if(who===current&&(['auctionBid','auctionConfirm','auctionCancel','auctionCorrectionApply','diceThrow','diceDeliver','diceCancel','diceCorrectionApply','raidCorrectionApply','guildDirectAwardCreate','guildDirectAwardRetry','guildDirectAward','raidLootDistribute'].includes(action)||action==='raidDecide'&&payload.decision==='approve')){invalidateRaidDkp(false);window.RFHomeDkpChanged?.()}catalogAfterWrite(action,who);if(who===current)window.RFMemberDirectoryChanged?.(action);return result}
 const weeklyWho=current,weeklyGuild=myGuild()?.guildId;const key=JSON.stringify([rfReadEpoch,action,payload]);let pending=RF_READ_INFLIGHT.get(key);
 if(!pending){pending=rfTransport(action,payload,true);RF_READ_INFLIGHT.set(key,pending);const clear=()=>{if(RF_READ_INFLIGHT.get(key)===pending)RF_READ_INFLIGHT.delete(key)};pending.then(clear,clear)}
 // Independent copies preserve existing callers' object ownership.
 const data=await pending;try{if(weeklyWho===current&&weeklyGuild&&weeklyGuild===myGuild()?.guildId&&['profileGet','memberDirectory','raidList'].includes(action))window.RFWeeklyObserve?.(action,data)}catch{}return JSON.parse(JSON.stringify(data));
}
async function apiRaw(action,payload={}){
 if(!endpoint())throw err('NOT_READY');
 let response;
 try{response=await fetch(config.apiUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,...payload}),credentials:'omit',cache:'no-store',redirect:'follow',signal:AbortSignal.timeout(action.startsWith('raid')?180000:action.startsWith('profile')||['guildItemDelete','guildEpgpAward','guildEpgpResume','guildCouncilAward'].includes(action)?60000:RF_READ_ACTIONS.has(action)?45000:20000)})}catch{throw err('NETWORK')}
 if(!response.ok)throw err('NETWORK');
 let json;try{json=await response.json()}catch{throw err('NETWORK')}
 if(!json||json.ok!==true){if(json?.code==='EXPIRED'&&action!=='session'&&current&&hasEffectiveCharacterContext()&&payload.token===rfEffectiveContextToken)requestCharacterContextReload(true);if(json?.code==='SITE_CLOSED'&&current&&current.role!=='admin')siteAccessApplyPublic({siteClosed:true,registrationEnabled:false,guestEnabled:false});if(json?.code==='GUEST_DISABLED'&&current?.role==='guest')siteAccessApplyPublic({...siteAccessPublic,guestEnabled:false});throw err(json?.code||'SERVER');}
 if(typeof json.emailAuthAvailable==='boolean')window.RFEmailAuth?.availability(json.emailAuthAvailable);
 return json;
}
function normalized(s){return String(s).trim().normalize('NFKC').toLowerCase()}
function checkName(s){if(!/^[a-zа-яё0-9_.-]{3,30}$/iu.test(s.normalize('NFKC')))throw err('INVALID')}
function checkSecret(s,min){if(s.length<min||s.length>128)throw err('INVALID_SECRET')}
async function derive(secret,salt){
 if(!crypto.subtle||!/^[a-f0-9]{64}$/.test(salt))throw err('SERVER');
 const raw=Uint8Array.from(salt.match(/../g),x=>parseInt(x,16));
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),'PBKDF2',false,['deriveBits']);
 const value=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:raw,iterations:config.iterations},key,256);
 return [...new Uint8Array(value)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
const RF_CHARACTER_CTX_KEY="rfnext.character.v1.session",RF_CHARACTER_PARENT_KEY="rfnext.character.v1.parent";
let rfNativeAccountToken=null,rfEffectiveContextToken=null,rfContextReloadPending=false;
function storedAccountToken(){return getStorage(sessionStorage,SESSION_KEY)||getStorage(localStorage,SESSION_KEY)}
function clearCharacterContext(){delStorage(sessionStorage,RF_CHARACTER_CTX_KEY);delStorage(sessionStorage,RF_CHARACTER_PARENT_KEY)}
function hasEffectiveCharacterContext(){return !!rfNativeAccountToken&&!!rfEffectiveContextToken&&rfEffectiveContextToken!==rfNativeAccountToken}
// Once navigation starts, another stale request must not reload again or clear the newly chosen context.
function requestCharacterContextReload(clear=false){if(rfContextReloadPending)return false;rfContextReloadPending=true;if(clear)clearCharacterContext();location.reload();return true}
function accountToken(){return rfNativeAccountToken||storedAccountToken()}
function token(){return rfEffectiveContextToken||accountToken()}
function clearLocal(){window.RFEmailAuth?.reset();rfNativeAccountToken=null;rfEffectiveContextToken=null;clearCharacterContext();delStorage(localStorage,SESSION_KEY);delStorage(sessionStorage,SESSION_KEY);delStorage(sessionStorage,GUEST_KEY);delStorage(sessionStorage,DASH_TAB_KEY)}
function storeSession(result,remember){
 clearLocal();if(!/^[a-f0-9]{64}$/.test(result.sessionToken)||!result.user)throw err('SERVER');
 if(!putStorage(remember?localStorage:sessionStorage,SESSION_KEY,result.sessionToken))throw err('SERVER');rfNativeAccountToken=result.sessionToken;rfEffectiveContextToken=result.sessionToken;
 if(remember)putStorage(localStorage,NICK_KEY,result.user.loginNickname||result.user.nickname);else delStorage(localStorage,NICK_KEY);
 showDashboard(result.user);
}
$('loginTab').onclick=()=>{if(!busy)setMode('login')};$('registerTab').onclick=()=>{if(!busy)setMode('register')};
$('recoverBtn').onclick=()=>{if(!busy){$('recName').value=$('loginName').value;setMode('recover')}};
$('backLogin').onclick=()=>{if(!busy)setMode('login')};
for(const b of document.querySelectorAll('[data-eye]'))b.onclick=()=>{const input=$(b.dataset.eye);const show=input.type==='password';input.type=show?'text':'password';(window.RFLocale?window.RFLocale.setAttr(b,'aria-label',show?'Скрыть значение':'Показать значение'):b.setAttribute('aria-label',show?'Скрыть значение':'Показать значение'));b.setAttribute('aria-pressed',String(show));b.textContent=show?'◎':'◉'};
$('saveLogin').onclick=()=>{if(busy)return;try{const name=$('loginName').value.trim();checkName(name);if(!putStorage(localStorage,NICK_KEY,name))throw err('SERVER');$('remember').checked=true;message('Позывной сохранён. Чтобы сохранить пароль, разрешите браузеру запомнить его после входа.')}catch(e){message(failure(e),true)}};
$('clearSaved').onclick=()=>{if(busy)return;clearLocal();delStorage(localStorage,NICK_KEY);$('loginName').value='';$('loginPassword').value='';$('remember').checked=false;message('Сохранённая сессия и позывной очищены. Если пароль сохранён браузером, удалите его в менеджере паролей Chrome.')};
$('guestBtn').onclick=async()=>{if(busy)return;try{if(endpoint()&&!config.demo)await siteAccessRefresh();if(siteAccessPublic.siteClosed||!siteAccessPublic.guestEnabled){message(errors[siteAccessPublic.siteClosed?'SITE_CLOSED':'GUEST_DISABLED'],true);return}putStorage(sessionStorage,GUEST_KEY,'1');showDashboard({nickname:'Гость',role:'guest'})}catch{message('Не удалось проверить доступ к сайту. Повторите позже.',true)}};
$('logout').onclick=async()=>{if(busy)return;if(current?.role==='guest'){clearLocal();showAuth();return}const t=accountToken();if(t){try{await api('logout',{token:t})}catch(e){if(!['EXPIRED','SITE_CLOSED'].includes(e.code)){message('Не удалось завершить серверную сессию. Проверьте связь.',true,'dashboardMessage');return}}}clearLocal();showAuth()};
$('loginForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const f=e.currentTarget;setBusy(f,true);try{const name=$('loginName').value.trim();checkName(name);message('Проверяем доступ…');const c=await api('challenge',{nickname:name});const passwordVerifier=await derive($('loginPassword').value,c.passwordSalt);const result=await api('login',{nickname:name,passwordVerifier,remember:$('remember').checked});storeSession(result,$('remember').checked);$('loginPassword').value=''}catch(e){message(failure(e),true)}finally{setBusy(f,false)}};
$('registerForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const f=e.currentTarget;setBusy(f,true);try{const name=$('regName').value.trim(),pass=$('regPassword').value,recovery=$('regRecovery').value;checkName(name);checkSecret(pass,10);checkSecret(recovery,16);if(pass!==$('regConfirm').value){message('Пароли не совпадают.',true);return}if(pass===recovery){message('Пароль и секретная фраза должны различаться.',true);return}message('Создаём аккаунт…');const c=await api('challenge',{nickname:name});const [passwordVerifier,recoveryVerifier]=await Promise.all([derive(pass,c.passwordSalt),derive(recovery,c.recoverySalt)]);const result=await api('register',{nickname:name,passwordVerifier,recoveryVerifier,remember:$('regRemember').checked});storeSession(result,$('regRemember').checked);f.reset()}catch(e){message(failure(e),true)}finally{setBusy(f,false)}};
$('recoverForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const f=e.currentTarget;setBusy(f,true);try{const name=$('recName').value.trim(),pass=$('recPassword').value,word=$('recWord').value;checkName(name);checkSecret(pass,10);checkSecret(word,16);if(pass!==$('recConfirm').value){message('Пароли не совпадают.',true);return}if(pass===word){message('Новый пароль не должен совпадать с секретной фразой.',true);return}message('Проверяем секретную фразу…');const c=await api('challenge',{nickname:name});const [passwordVerifier,recoveryVerifier]=await Promise.all([derive(pass,c.passwordSalt),derive(word,c.recoverySalt)]);await api('recover',{nickname:name,passwordVerifier,recoveryVerifier});clearLocal();f.reset();$('loginName').value=name;setMode('login');message('Пароль изменён. Войдите с новым паролем.')}catch(e){message(failure(e),true)}finally{setBusy(f,false)}};
let checkingSession=false;
function setOnline(on){(window.RFLocale?window.RFLocale.setText($('connection'),on?'● СЕРВЕР НА СВЯЗИ':'● НЕТ СВЯЗИ'):$('connection').textContent=on?'● СЕРВЕР НА СВЯЗИ':'● НЕТ СВЯЗИ');$('connection').classList.toggle('offline',!on)}
async function init(){
 if(checkingSession)return;checkingSession=true;
 const saved=getStorage(localStorage,NICK_KEY);if(saved)$('loginName').value=saved;
 rfNativeAccountToken=storedAccountToken();if(getStorage(sessionStorage,RF_CHARACTER_CTX_KEY)&&getStorage(sessionStorage,RF_CHARACTER_PARENT_KEY)!==rfNativeAccountToken)clearCharacterContext();
 rfEffectiveContextToken=rfNativeAccountToken&&(getStorage(sessionStorage,RF_CHARACTER_CTX_KEY)||rfNativeAccountToken);
 const t=token(),isGuest=getStorage(sessionStorage,GUEST_KEY);
 $('sessionRetry').hidden=true;$('sessionBack').hidden=true;(window.RFLocale?window.RFLocale.setText($('sessionStatus'),'Подключаем личный кабинет…'):$('sessionStatus').textContent='Подключаем личный кабинет…');
 if(!endpoint()){showAuth();(window.RFLocale?window.RFLocale.setText($('connection'),'● ПРЕДПРОСМОТР'):$('connection').textContent='● ПРЕДПРОСМОТР');$('connection').classList.add('offline');message('Гостевой режим доступен. Регистрация и вход заработают после подключения Apps Script.');if(isGuest)showDashboard({role:'guest',nickname:'Гость'},true);checkingSession=false;return}
 try{
  if(t){
   $('auth').hidden=true;$('sessionLoading').hidden=false;
   try{const r=await api('session',{token:t});setOnline(true);showDashboard(r.user,true);return}
   catch(e){if(['EXPIRED','SITE_CLOSED'].includes(e.code)){if(hasEffectiveCharacterContext()){requestCharacterContextReload(true);return}clearLocal();showAuth();message(errors[e.code],true);if(e.code==='SITE_CLOSED')siteAccessApplyPublic({siteClosed:true,registrationEnabled:false})}else{setOnline(false);(window.RFLocale?window.RFLocale.setText($('sessionStatus'),'Не удалось проверить сохранённую сессию. Она сохранена; повторите проверку, когда связь восстановится.'):$('sessionStatus').textContent='Не удалось проверить сохранённую сессию. Она сохранена; повторите проверку, когда связь восстановится.');$('sessionRetry').hidden=false;$('sessionBack').hidden=false;return}}
  }else{showAuth();try{await siteAccessRefresh();setOnline(true);if(isGuest&&!siteAccessPublic.siteClosed&&siteAccessPublic.guestEnabled)showDashboard({role:'guest',nickname:'Гость'},true);else if(siteAccessPublic.siteClosed)message(errors.SITE_CLOSED,true);else if(isGuest&&!siteAccessPublic.guestEnabled){delStorage(sessionStorage,GUEST_KEY);message(errors.GUEST_DISABLED,true)}}catch{setOnline(false)}}
 }finally{checkingSession=false}
}
window.addEventListener('storage',e=>{if(e.key===SESSION_KEY&&rfNativeAccountToken&&storedAccountToken()!==rfNativeAccountToken)requestCharacterContextReload(true)});
$('sessionRetry').onclick=init;
$('sessionBack').onclick=()=>{clearLocal();showAuth()};
// The previous implementation may have installed a PWA service worker on this exact scope.
// Updating the old worker removes only its own prefixed caches; no new PWA is installed.
if(!config.demo){(()=>{let sw;try{sw=navigator.serviceWorker}catch(e){if(e?.name==='SecurityError')return;throw e;}if(!sw)return;sw.getRegistrations().then(rs=>{const scope=new URL('./',location.href).href;for(const r of rs)if(r.scope===scope&&[r.active,r.waiting,r.installing].some(w=>w&&new URL(w.scriptURL).pathname.endsWith('/sw.js')))r.update().catch(()=>{})}).catch(()=>{})})()}
// Stage 2: authenticated guild actions. All authorization stays on the server.
const guildErrors={INVALID_TRANSFER:'Передача не выполнена: проверьте точный позывной и принадлежность игрока к гильдии.',INVALID_GUILD:'Проверьте название (2–40 символов) и описание (до 500 символов).',GUILD_TAKEN:'Гильдия с таким названием уже существует.',IN_GUILD:'Игрок уже состоит в гильдии.',PENDING_GUILD:'Сначала отзовите текущую заявку.',GUILD_NOT_FOUND:'Гильдия больше недоступна.',NO_APPLICATION:'Заявка уже обработана. Обновите список.',FORBIDDEN:'Только глава этой гильдии может рассматривать заявки.'};
let guildBusy=false,guildRevision=0,guildData=null,guildGrant=null,guildGrantFlight=null;
const el=(tag,txt,cls)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x};
function guildBtn(label,handler){const b=el('button',label,'compact');b.type='button';b.disabled=guildBusy;b.onclick=handler;return b}
function guildError(e){if(e?.code==='CHARACTER_GUILD_CONFLICT')return 'Другой ваш персонаж уже состоит, записан или был исключён из этой гильдии.';if(e?.code==='RECRUIT_CHANGED')return 'Анкета набора обновилась. Откройте её снова.';if(e?.code==='RECRUIT_REQUIRED'||e?.code==='RECRUIT_INVALID')return 'Проверьте поля анкеты набора.';return guildErrors[e?.code]||failure(e)}
function guildDisable(on){guildBusy=on;for(const id of ['guildPanel','guildRoster','guildApplications','guildIconPanel'])for(const b of $(id).querySelectorAll('button'))b.disabled=on}
// The initial guild list already verifies the role. Re-use it on navigation, recheck only on an explicit
// refresh or after five minutes when actually entering management. Every write is still server-authorized.
function rememberGuildGrant(data){const m=data?.membership;guildGrant=current&&m?{who:current,gid:m.guildId,role:m.role,at:Date.now()}:null}
const guildSnapshot=x=>JSON.stringify([x?.membership,x?.pending,x?.roster,x?.applications,x?.guilds]);
async function refreshManagementGrant(force=false){
 const who=current,m=myGuild();if(!who||!m||!managementRole||guildBusy)return;
 if(guildGrantFlight?.who===who&&guildGrantFlight.gid===m.guildId)return guildGrantFlight.promise;
 if(!force&&guildGrant?.who===who&&guildGrant.gid===m.guildId&&guildGrant.role===m.role&&Date.now()-guildGrant.at<300000)return;
 const entry={who,gid:m.guildId,revision:guildRevision,promise:null};guildGrantFlight=entry;
 const b=$('guildManagementRefresh');if(b)b.disabled=true;
 entry.promise=(async()=>{try{const avatarEpoch=rfHeaderAvatarEpoch,x=await api('guildList',{token:token(),...rfHeaderAvatarParams()});if(who!==current||entry.revision!==guildRevision||myGuild()?.guildId!==entry.gid)return;
 rfHeaderAvatarAccept(x.ownAvatar,avatarEpoch);if(guildSnapshot(x)!==guildSnapshot(guildData))renderGuilds(x);else rememberGuildGrant(x);
 if(force&&activeDashboardTab==='manage')message('Данные гильдии обновлены.',false,'guildManagementMessage')
 }catch(e){if(who!==current||entry.revision!==guildRevision)return;if(['FORBIDDEN','EXPIRED','NO_GUILD'].includes(e?.code)){guildGrant=null;guildData=null;catalogClear();clearHome();setManagementRole(null);syncTaskNavigation(null)}else if(activeDashboardTab==='manage')message('Не удалось обновить полномочия. Повторите проверку позже.',true,'guildManagementMessage')}
 finally{if(guildGrantFlight===entry){guildGrantFlight=null;if(b)b.disabled=false}}})();return entry.promise
}
function renderGuilds(data){rememberGuildGrant(data);catalogGuildSync(data);
 guildData=data;
 const guest=current?.role==='guest',m=data.membership,p=data.pending,mine=data.guilds.find(g=>g.id===m?.guildId);showGuildIcon(!guest&&m?(m.icon||mine?.icon):null);$('guildIconPanel').hidden=!(m?.role==='leader'&&m.status!=='suspended');if(!$('guildIconPanel').hidden)iconReset('guildIcon',m.icon||mine?.icon);else iconReset('guildIcon',null,false);
 rfResidualParts($('portalTitle'),!guest&&m?[['raw',m.name]]:[['ui','ГИЛЬДЕЙСКИЙ ПОРТАЛ']]);(window.RFLocale?window.RFLocale.setText($('portalSubtitle'),!guest&&m?'Личный кабинет гильдии · DKP MMORPG':'Твоя гильдия. Твой путь.'):$('portalSubtitle').textContent=!guest&&m?'Личный кабинет гильдии · DKP MMORPG':'Твоя гильдия. Твой путь.');
 setManagementRole(guest||m?.status==='suspended'?null:m?.role);syncTaskNavigation(guest?null:m);showHomeIdentity(guest?null:m,mine);
 rfResidualParts($('guildState'),guest?[['ui','Гостевой режим: доступен только просмотр.']]:m?.status==='suspended'?[['ui','Гильдия '],['raw',m.name],['ui',' временно приостановлена администратором.']]:m?[['ui','Моя гильдия: '],['raw',m.name+' · '],['ui',m.role==='leader'?'Глава гильдии':m.role==='officer'?'Офицер':'Участник']]:p?[['ui','Заявка в '],['raw',p.name],['ui',' ожидает решения главы.']]:[['ui','Вы ещё не состоите в гильдии.']]);
 $('guildCreateBox').hidden=!!(guest||m||p);
 if(m||p||guest)$('guildCreateForm').hidden=true;
 $('guildApplications').hidden=!(m&&m.role==='leader');
 const roster=$('guildRosterList');roster.replaceChildren();$('guildRoster').hidden=m?.role!=='leader'||m.status==='suspended';
 if(!$('guildRoster').hidden)for(const member of data.roster||[]){
  const row=el('div',undefined,'application');row.dataset.guildUserId=member.userId;row.append(memberLink(member.nickname,member.userId),(window.RFLocale?.trackText||((x)=>x))(el('span',member.role==='leader'?'Глава':member.role==='officer'?'Офицер':'Участник','hint')));
  if(member.role!=='leader'){const controls=el('div',undefined,'guild-actions');const roleLabel=member.role==='officer'?'Снять с должности':'Назначить офицером';controls.append(rfCatalogActionIcon(guildBtn(roleLabel,()=>guildAction('guildOfficer',{guildId:m.guildId,userId:member.userId,role:member.role==='officer'?'member':'officer'},'Роль обновлена.')),roleLabel,roleLabel+' · '+member.nickname));controls.append(rfCatalogActionIcon((window.RFLocale?.trackText||((x)=>x))(guildBtn('Передать главенство',async ()=>{if(current?.role==='guest'||guildData?.membership?.role!=='leader')return;const confirmation=(await window.RFDialog.input(window.RFDialog.t('Передача главенства: ')+member.nickname+window.RFDialog.t(' станет главой, а вы останетесь обычным участником. Права администратора сайта не меняются. Для подтверждения введите точно позывной нового главы: ')+member.nickname));if(confirmation===member.nickname)guildAction('guildTransferLeadership',{guildId:m.guildId,userId:member.userId,confirm:confirmation},'Главенство передано '+member.nickname+'. Вы остались участником гильдии.') })),'Передать главенство','Передать главенство · '+member.nickname));row.append(controls)}
  roster.append(row);
 }
 const applicants=$('guildApplicants');applicants.replaceChildren();
 if(m?.role==='leader'){
  if(!data.applications.length)applicants.append((window.RFLocale?.trackText||((x)=>x))(el('p','Новых заявок нет.','muted')));
  for(const a of data.applications){
   const row=el('div',undefined,'application');row.dataset.reviewId=String(a.userId);row.append(el('strong',a.nickname));
   const controls=el('div',undefined,'guild-actions');
   controls.append((window.RFLocale?.trackText||((x)=>x))(guildBtn('Принять',()=>guildAction('guildDecide',{guildId:m.guildId,userId:a.userId,decision:'accept'},'Игрок принят в гильдию.'))),(window.RFLocale?.trackText||((x)=>x))(guildBtn('Отклонить',()=>guildAction('guildDecide',{guildId:m.guildId,userId:a.userId,decision:'reject'},'Заявка отклонена.'))));
   row.append(controls);applicants.append(row);
  }
 }
 const list=$('guildList');list.replaceChildren();
 if(!data.guilds.length)list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Пока нет ни одной гильдии.','muted')));
 for(const g of data.guilds){
  const card=el('article',undefined,'guild-card'),top=el('div',undefined,'guild-card-title');
  top.append(iconTitle(g.name,g.icon),el('span',String(g.memberCount)+' чел.','guild-count'));card.append(top,el('p','Глава: '+g.leader,'muted'));
  if(g.description)card.append(el('p',g.description,'guild-description'));
  if(m?.guildId===g.id)card.append((window.RFLocale?.trackText||((x)=>x))(el('span','Моя гильдия','guild-tag')));
  if(p?.guildId===g.id){card.append((window.RFLocale?.trackText||((x)=>x))(el('span','Заявка подана','guild-tag')),(window.RFLocale?.trackText||((x)=>x))(guildBtn('Отозвать заявку',()=>guildAction('guildWithdraw',{guildId:g.id},'Заявка отозвана.'))));if(window.RFRecruitmentOpen)card.append((window.RFLocale?.trackText||((x)=>x))(guildBtn('Моя анкета',()=>window.RFRecruitmentOpen(g,true))))}
  else if(!guest&&!m&&!p)card.append((window.RFLocale?.trackText||((x)=>x))(guildBtn('Подать заявку',()=>window.RFRecruitmentOpen?window.RFRecruitmentOpen(g):guildAction('guildApply',{guildId:g.id},'Заявка отправлена.'))));
  list.append(card);
 }
 window.RFRecruitmentRender?.(data);
}
async function loadGuilds(){
 const revision=++guildRevision,who=current,hadData=!!guildData;guildBusy=false;
 if(!hadData){window.RFRecruitmentRender?.(null);guildData=null;guildGrant=null;clearHome();window.RFHomeDkpLoading?.();
 $('guildCreateForm').hidden=true;$('guildCreateBox').hidden=true;$('guildApplications').hidden=true;$('guildRoster').hidden=true;$('guildIconPanel').hidden=true;
 (window.RFLocale?window.RFLocale.setText($('guildState'),'Загрузка каталога…'):$('guildState').textContent='Загрузка каталога…');$('guildList').replaceChildren()}message('',false,'guildMessage');
 try{const avatarEpoch=rfHeaderAvatarEpoch,data=await api('guildList',who?.role==='guest'?{}:{token:token(),withDkpSummary:true,...rfHeaderAvatarParams()});if(revision===guildRevision&&current===who){rfHeaderAvatarAccept(data.ownAvatar,avatarEpoch);renderGuilds(data)}}
 catch(e){if(revision===guildRevision&&current===who){const denied=['NO_GUILD','FORBIDDEN','EXPIRED'].includes(e?.code);if(denied||!hadData){guildData=null;guildGrant=null;catalogClear();clearHome();setManagementRole(null);syncTaskNavigation(null);(window.RFLocale?window.RFLocale.setText($('homeGuildName'),'Не удалось загрузить гильдию'):$('homeGuildName').textContent='Не удалось загрузить гильдию');window.RFHomeDkpGuildFailed?.();(window.RFLocale?window.RFLocale.setText($('guildState'),'Не удалось загрузить каталог.'):$('guildState').textContent='Не удалось загрузить каталог.')}message(guildError(e),true,'guildMessage')}}
}
function guildActionMessage(text,error,action){message(text,error,'guildMessage');if(['guildOfficer','guildTransferLeadership','guildDecide','guildIconSave'].includes(action))message(text,error,'guildManagementMessage')}
async function guildAction(action,payload,success){
 if(guildBusy||!current||current.role==='guest')return;
 const who=current,revision=++guildRevision;guildDisable(true);guildActionMessage('Выполняем…',false,action);
 try{const data=await api(action,{...payload,token:token()});if(revision!==guildRevision||current!==who)return;guildBusy=false;renderGuilds(data);guildActionMessage(success,false,action);if(action==='guildCreate'){$('guildCreateForm').reset();loadProfile()}if(action==='guildTransferLeadership'){clearRaid();loadProfile();message(success,false,'dashboardMessage')}}
 catch(e){if(revision===guildRevision&&current===who)guildActionMessage(guildError(e),true,action)}
 finally{if(revision===guildRevision&&current===who)guildDisable(false)}
}
$('guildRefresh').onclick=()=>{if(!guildBusy)loadGuilds()};if($('guildManagementRefresh'))$('guildManagementRefresh').onclick=()=>refreshManagementGrant(true);
$('guildCreateToggle').onclick=()=>{$('guildCreateForm').hidden=!$('guildCreateForm').hidden;if(!$('guildCreateForm').hidden)$('guildName').focus()};
$('guildCreateForm').onsubmit=e=>{e.preventDefault();guildAction('guildCreate',{name:$('guildName').value,description:$('guildDescription').value},'Гильдия создана. Вы её глава.')};

const PROFILE_FIELDS=[['attack','profileAttack','Общая атака'],['defense','profileDefense','Общая защита'],['accuracy','profileAccuracy','Общая меткость'],['evasion','profileEvasion','Уклонение'],['combatPower','profileCombatPower','Боевая мощь'],['level','profileLevel','Уровень']];
let profileData=null,profileDataOwner=null,profileBusy=false,profileRevision=0,reviewRevision=0,files={stats:null,hud:null};
let fileGeneration={stats:0,hud:0};
let previewUrls={stats:null,hud:null};
let recognized={stats:null,hud:null},correctedOrder=false;
function clearProfileFiles(){window.RFOCR?.cancelRegions();
 if($('screenshotDialog').open)$('screenshotDialog').close();$('zoomImage').removeAttribute('src');
 profileRevision++;reviewRevision++;resetManagerReads('review');$('reviewsRefresh').disabled=false;profileBusy=false;recognized={stats:null,hud:null};correctedOrder=false;
 for(const kind of ['stats','hud']){
  fileGeneration[kind]++;
  if(previewUrls[kind])URL.revokeObjectURL(previewUrls[kind]);previewUrls[kind]=null;files[kind]=null;
  $(kind+'Preview').removeAttribute('src');$(kind+'Preview').hidden=true;$(kind+'Crop').removeAttribute('src');$(kind+'Crop').hidden=true;$(kind+'Zoom').hidden=true;$(kind+'File').value='';$(kind+'Status').textContent='';
 }
 $('profileForm').hidden=true;
 $('reviewList').replaceChildren();$('profileReviews').hidden=true;
}
function profileError(e){
 return ({GUILD_SUSPENDED:'Гильдия временно приостановлена.',INVALID_STATS:'Проверьте все шесть чисел.',INVALID_IMAGE:'Для отправки со снимками нужны два разных полных скриншота. Для ручной заявки уберите оба снимка.',PROFILE_PENDING:'Уже есть заявка на проверку. Дождитесь решения или отзовите её.',SELF_REVIEW:'Свои данные может подтверждать только глава. Попросите другого проверяющего.',NO_REVIEW:'Заявка уже обработана.',FORBIDDEN:'Недостаточно прав для этого действия.',NOT_FOUND:'Данные или изображение не найдены.'})[e?.code]||guildError(e);
}
function profileGrid(target,data){
 target.replaceChildren();
 if(!data){target.append((window.RFLocale?.trackText||((x)=>x))(el('p','Характеристики ещё не сохранены.','muted')));return}
 for(const [key,,label] of PROFILE_FIELDS){
  const cell=el('div',undefined,'profile-stat');
  cell.append((window.RFLocale?.trackText||((x)=>x))(el('span',label)),el('strong',data[key]!==undefined&&data[key]!==''?Number(data[key]).toLocaleString('ru-RU'):'—'));
  target.append(cell);
 }
}

// Compact read-only table for own confirmed/pending values; upload/edit and review stay unchanged.
function profileTable(target,data,label){
 target.replaceChildren();
 const configured=window.RFCharacterStatRows?.(data,label);
 if(!data&&!configured){target.append((window.RFLocale?.trackText||((x)=>x))(el('p','Характеристики ещё не сохранены.','muted')));return}
 if(target.id==='profileConfirmed'){
  const rows=configured||PROFILE_FIELDS.map(([key,,name])=>[name,data?.[key]]),builtins=window.RFCharacterStatBuiltinFields?.(PROFILE_FIELDS.map(([id,,name])=>[id,name]))||PROFILE_FIELDS.map(([id,,name])=>[id,name]);
  const powerLabel=builtins.find(([id])=>id==='combatPower')?.[1],powerIndex=powerLabel?rows.findIndex(([name])=>name===powerLabel):-1;
  const formatted=raw=>raw!==null&&raw!==undefined&&raw!==''&&Number.isFinite(Number(raw))?Number(raw).toLocaleString('ru-RU',{maximumFractionDigits:20}):'—';
  if(powerIndex>=0){const power=el('section',undefined,'rf-character-power');const powerName=el('span',powerLabel);if(!configured)window.RFLocale?.trackText(powerName);power.append(powerName,el('strong',formatted(rows[powerIndex][1])),(window.RFLocale?.trackText||((x)=>x))(el('p','Подтверждённое значение','hint')));target.append(power)}
  const others=rows.filter((_,i)=>i!==powerIndex);if(others.length){const cards=el('div',undefined,'rf-character-stat-cards');(window.RFLocale?window.RFLocale.setAttr(cards,'aria-label','Подтверждённые характеристики персонажа'):cards.setAttribute('aria-label','Подтверждённые характеристики персонажа'));for(const [name,value] of others){const tile=el('div',undefined,'rf-character-stat-card');const labelNode=el('span',name);if(!configured)window.RFLocale?.trackText(labelNode);tile.append(labelNode,el('strong',formatted(value)));cards.append(tile)}target.append(cards)}
  if(!rows.length)target.append((window.RFLocale?.trackText||((x)=>x))(el('p','Глава пока не настроил отображаемые характеристики.','hint')));return;
 }
 const table=el('table',undefined,'profile-value-table');
 table.setAttribute('aria-label',label);
 const head=el('thead'),headers=el('tr');for(const text of ['Показатель','Значение']){const th=el('th',text);th.setAttribute('scope','col');headers.append(th)}head.append(headers);table.append(head);
 const body=el('tbody');for(const [name,raw] of configured||PROFILE_FIELDS.map(([key,,name])=>[name,data?.[key]])){
  const row=el('tr'),th=el('th',name),available=raw!==null&&raw!==undefined&&raw!==''&&Number.isFinite(Number(raw));
  th.setAttribute('scope','row');row.append(th,el('td',available?Number(raw).toLocaleString('ru-RU',{maximumFractionDigits:20}):'—'));body.append(row);
 }
 table.append(body);target.append(table);
}
function renderProfile(data){
 profileData=data;profileDataOwner=current;window.RFHeaderMetrics?.();const p=data.latest;
 $('profileState').textContent=data.guildRole?'Гильдия: '+data.guildName+'. Новые данные проходят проверку.':'Вы без гильдии. Подтверждённые вами данные сохраняются сразу.';
 profileTable($('profileConfirmed'),data.profile,'Подтверждённые характеристики персонажа');
 $('profilePending').hidden=!p||p.status==='approved';
 if(p&&p.status!=='approved'){$('profilePendingValues').replaceChildren(el('p',({pending:'Ожидает проверки',rejected:'Отклонено',withdrawn:'Отозвано'})[p.status]||p.status,'guild-tag'));const grid=el('div',undefined,'profile-summary');profileTable(grid,p,'Характеристики последней заявки');$('profilePendingValues').append(grid);if(p.evidence==='manual')$('profilePendingValues').append((window.RFLocale?.trackText||((x)=>x))(el('p','Ручной ввод · без скриншотов','hint')));if(p.status==='rejected')$('profilePendingValues').append((window.RFLocale?.trackText||((x)=>x))(el('p','Исправьте сведения и отправьте повторно, при необходимости со скриншотами.','hint')));}
 $('profileWithdraw').hidden=p?.status!=='pending';
 $('profileEditToggle').hidden=p?.status==='pending'||window.RFCharacterStatBaseVisible?.()===false;if(window.RFCharacterStatBaseVisible?.()===false)$('profileForm').hidden=true;
 if(p?.status==='pending')$('profileForm').hidden=true;
 (window.RFLocale?window.RFLocale.setText($('profileSave'),data.guildRole?'Отправить на проверку →':'Сохранить →'):$('profileSave').textContent=data.guildRole?'Отправить на проверку →':'Сохранить →');
 for(const [key,field] of PROFILE_FIELDS)$(field).value=(p?.status==='rejected'?p:data.profile)?.[key]??'';
 $('profileReviews').hidden=!managementRole;
 if(!$('profileReviews').hidden&&managerListVisible())loadReviews();
}
async function loadProfile(){
 if(!current||current.role==='guest')return;
 const who=current,revision=++profileRevision;profileBusy=false;
 $('profileEditToggle').hidden=true;(window.RFLocale?window.RFLocale.setText($('profileState'),'Загрузка профиля…'):$('profileState').textContent='Загрузка профиля…');message('',false,'profileMessage');
 try{const x=await api('profileGet',{token:token()});if(who===current&&revision===profileRevision)renderProfile(x)}
 catch(e){if(who===current&&revision===profileRevision){(window.RFLocale?window.RFLocale.setText($('profileState'),'Нет данных профиля.'):$('profileState').textContent='Нет данных профиля.');message(profileError(e),true,'profileMessage')}}
}
function profileSetBusy(on){profileBusy=on;for(const b of $('profileForm').querySelectorAll('button,input'))b.disabled=on;$('profileRefresh').disabled=on;$('profileWithdraw').disabled=on;$('profileEditToggle').disabled=on}
function profileEditing(){
 if(profileBusy||!profileData||profileData.latest?.status==='pending'||window.RFCharacterStatBaseVisible?.()===false)return;
 const form=$('profileForm');form.hidden=!form.hidden;$('profileEditToggle').setAttribute('aria-expanded',String(!form.hidden));if(!form.hidden)form.scrollIntoView?.({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
}
let zoomLevel=1;
function setZoom(n){zoomLevel=Math.min(5,Math.max(1,n));$('zoomImage').dataset.zoom=String(zoomLevel);$('zoomLabel').textContent=[100,150,200,300,400][zoomLevel-1]+'%'}
function openZoom(src){if(!src)return;$('zoomImage').src=src;setZoom(1);const d=$('screenshotDialog');if(!d.open)d.showModal()}
$('zoomIn').onclick=()=>setZoom(zoomLevel+1);$('zoomOut').onclick=()=>setZoom(zoomLevel-1);$('zoomClose').onclick=()=>$('screenshotDialog').close();
$('screenshotDialog').onclose=()=>$('zoomImage').removeAttribute('src');
for(const kind of ['stats','hud']){
 $(kind+'Zoom').onclick=()=>openZoom(previewUrls[kind]);
 $(kind+'Preview').onclick=()=>openZoom(previewUrls[kind]);
 $(kind+'Crop').onclick=()=>openZoom($(kind+'Crop').src);
}
async function showCrop(slot,kind,gen){
 if(!window.RFOCR?.cropPreview||!files[slot])return;
 try{const src=await window.RFOCR.cropPreview(files[slot],kind);if(gen!==fileGeneration[slot])return;$(slot+'Crop').src=src;$(slot+'Crop').hidden=false}catch{}
}
const statKeys=['attack','defense','accuracy','evasion'];
function statCount(r){return statKeys.filter(k=>r?.[k]!==null&&r?.[k]!==undefined).length}
async function tryAlternateStats(){
 if($('profileOCRMode').value==='regions'||!files.stats||!files.hud||!recognized.stats||!recognized.hud)return;
 const snapshot=[fileGeneration.stats,fileGeneration.hud],who=current;
 let detected=false;
 if(window.RFOCR.statsPanelScore){
  const [a,b]=await Promise.all([window.RFOCR.statsPanelScore(files.stats),window.RFOCR.statsPanelScore(files.hud)]).catch(()=>[0,0]);
  detected=b>18&&b>a+12;
 }
 if(!detected&&statCount(recognized.stats)>=4)return;
 const result=await window.RFOCR.read(files.hud,'stats').catch(()=>null);
 if(who!==current||snapshot[0]!==fileGeneration.stats||snapshot[1]!==fileGeneration.hud)return;
 if(result&&(detected&&statCount(result)>=2||statCount(result)>statCount(recognized.stats)&&statCount(result)>=3)){
  for(const [key,field] of PROFILE_FIELDS)if(statKeys.includes(key)&&result[key]!=null&&($(field).value===''||String($(field).value)===String(recognized.stats[key])))$(field).value=result[key];
  correctedOrder=true;
  showCrop('hud','stats',snapshot[1]);showCrop('stats','hud',snapshot[0]);
  (window.RFLocale?window.RFLocale.setText($('statsStatus'),'Характеристики найдены на втором скриншоте. Проверьте числа.'):$('statsStatus').textContent='Характеристики найдены на втором скриншоте. Проверьте числа.');
 }
}
async function selectScreenshot(kind){
 window.RFOCR?.cancelRegions();const input=$(kind+'File'),file=input.files?.[0],gen=++fileGeneration[kind],who=current,manual=$('profileOCRMode').value==='regions';
 recognized[kind]=null;correctedOrder=false;
 if(previewUrls[kind])URL.revokeObjectURL(previewUrls[kind]);previewUrls[kind]=null;files[kind]=null;
 $(kind+'Preview').removeAttribute('src');$(kind+'Preview').hidden=true;$(kind+'Crop').removeAttribute('src');$(kind+'Crop').hidden=true;$(kind+'Zoom').hidden=true;$(kind+'Status').textContent='';
 if(!file)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024){input.value='';(window.RFLocale?window.RFLocale.setText($(kind+'Status'),'Выберите PNG, JPG или WebP до 20 МБ.'):$(kind+'Status').textContent='Выберите PNG, JPG или WebP до 20 МБ.');return}
 for(const [key,field] of PROFILE_FIELDS)if(!manual&&(['attack','defense','accuracy','evasion'].includes(key))===(kind==='stats'))$(field).value='';
 files[kind]=file;const u=URL.createObjectURL(file);previewUrls[kind]=u;$(kind+'Preview').src=u;$(kind+'Preview').hidden=false;$(kind+'Zoom').hidden=false;
 if(manual){
  (window.RFLocale?window.RFLocale.setText($(kind+'Status'),'Выделите область каждого показателя на снимке.'):$(kind+'Status').textContent='Выделите область каждого показателя на снимке.');
  try{const result=await window.RFOCR.chooseRegions(file,PROFILE_FIELDS.map(([key,,label])=>({key,label})),{templateKey:JSON.stringify([current?.userId,myGuild()?.guildId,'profile',kind])});if(who!==current||gen!==fileGeneration[kind])return;if(result)for(const [key,field] of PROFILE_FIELDS)if(Object.hasOwn(result.values,key))$(field).value=result.values[key];(window.RFLocale?window.RFLocale.setText($(kind+'Status'),'Проверьте числа перед отправкой или введите их вручную.'):$(kind+'Status').textContent='Проверьте числа перед отправкой или введите их вручную.')}catch{if(who===current&&gen===fileGeneration[kind])(window.RFLocale?window.RFLocale.setText($(kind+'Status'),'Введите числа вручную по снимку.'):$(kind+'Status').textContent='Введите числа вручную по снимку.')}return;
 }
 showCrop(kind,kind,gen);
 (window.RFLocale?window.RFLocale.setText($(kind+'Status'),'Распознаём цифры… При первом запуске загрузка может занять время.'):$(kind+'Status').textContent='Распознаём цифры… При первом запуске загрузка может занять время.');
 try{
  if(!window.RFOCR)throw Error('OCR unavailable');
  const result=await window.RFOCR.read(file,kind);
  if(who!==current||gen!==fileGeneration[kind])return;
  recognized[kind]=result;
  for(const [key,field] of PROFILE_FIELDS)if(Object.hasOwn(result,key)&&result[key]!==null&&$(field).value==='')$(field).value=result[key];
  const count=Object.values(result).filter(v=>v!==null).length;
  (window.RFLocale?window.RFLocale.setText($(kind+'Status'),count===Object.keys(result).length?'Распознано. Проверьте цифры перед сохранением.':'Не все цифры удалось распознать. Заполните недостающие вручную.'):$(kind+'Status').textContent=count===Object.keys(result).length?'Распознано. Проверьте цифры перед сохранением.':'Не все цифры удалось распознать. Заполните недостающие вручную.');
  await tryAlternateStats();
 }catch(e){if(who===current&&gen===fileGeneration[kind]){recognized[kind]={};(window.RFLocale?window.RFLocale.setText($(kind+'Status'),'Распознавание недоступно. Введите цифры вручную по скриншоту.'):$(kind+'Status').textContent='Распознавание недоступно. Введите цифры вручную по скриншоту.');await tryAlternateStats().catch(()=>{})}}
}
function discardProfileEvidence(){window.RFOCR?.cancelRegions();
 if(profileBusy)return;
 recognized={stats:null,hud:null};correctedOrder=false;
 for(const kind of ['stats','hud']){fileGeneration[kind]++;if(previewUrls[kind])URL.revokeObjectURL(previewUrls[kind]);previewUrls[kind]=null;files[kind]=null;$(kind+'File').value='';$(kind+'Preview').removeAttribute('src');$(kind+'Preview').hidden=true;$(kind+'Crop').removeAttribute('src');$(kind+'Crop').hidden=true;$(kind+'Zoom').hidden=true;$(kind+'Status').textContent=''}
 message('Скриншоты убраны. Введённые числа сохранены в форме.',false,'profileMessage');
}
$('profileDiscardEvidence').onclick=discardProfileEvidence;
async function submitProfile(e){
 e.preventDefault();if(profileBusy||!current||!profileData||profileData.latest?.status==='pending')return;const manual=!files.stats&&!files.hud;if(profileData.guildRole&&!manual&&(!files.stats||!files.hud)){message(profileError(err('INVALID_IMAGE')),true,'profileMessage');return;}
 const who=current,rev=++profileRevision;profileSetBusy(true);message('Сохраняем характеристики…',false,'profileMessage');
 try{
  const payload={token:token()};
  for(const [key,field] of PROFILE_FIELDS){const val=$(field).value;if(val===''||!Number.isSafeInteger(Number(val)))throw err('INVALID_STATS');payload[key]=Number(val)}
  if(manual){payload.manualEntry=true;}else if(profileData.guildRole){
   payload.statsImage=await window.RFOCR.compress(files[correctedOrder?'hud':'stats']);
   payload.hudImage=await window.RFOCR.compress(files[correctedOrder?'stats':'hud']);
  }
  if(who!==current||rev!==profileRevision)return;
  const r=await api('profileSubmit',payload);
  if(who!==current||rev!==profileRevision)return;
  // Both uploads are temporary; only reviewer retains images until approval.
  clearProfileFiles();renderProfile({...r,guildRole:profileData.guildRole,guildName:profileData.guildName});message(r.latest.status==='pending'?'Отправлено на проверку.':manual?'Характеристики сохранены.':'Характеристики сохранены; скриншоты удалены.',false,'profileMessage');
 }catch(e){if(who===current&&rev===profileRevision)message(profileError(e),true,'profileMessage')}
 finally{profileSetBusy(false)}
}
function loadReviews(force=false){return managerListRead('review',force===true,loadReviewsFetch)}
async function loadReviewsFetch(entry){
 const who=current,rev=++reviewRevision;const list=$('reviewList');list.replaceChildren((window.RFLocale?.trackText||((x)=>x))(el('p','Загрузка заявок…','muted')));message('',false,'reviewMessage');
 try{
  const r=await api('profileReviewList',{token:token()});if(who!==current||rev!==reviewRevision||!currentManagerRead('review',entry))return;
  entry.at=Date.now();entry.backoff=0;list.replaceChildren();if(!r.reviews.length)list.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет заявок на проверку.','muted')));
  for(const a of r.reviews){
   const card=el('article',undefined,'guild-card'),grid=el('div',undefined,'profile-summary');
   card.dataset.reviewId=String(a.id);card.dataset.reviewOwn=String(a.own===true);card.append(el('strong',a.nickname),grid);profileGrid(grid,a);const pics=el('div',undefined,'review-images');const actions=el('div',undefined,'guild-actions');
   const manual=a.evidence==='manual',partial=a.evidence==='partial';const approve=(window.RFLocale?.trackText||((x)=>x))(guildBtn('Подтвердить',async ()=>{if(manual&&!(await window.RFDialog.ask(window.RFDialog.t('Подтвердить характеристики ')+a.nickname+window.RFDialog.t(' без скриншотов? Цифры введены вручную.'))))return;return decideProfile(a.id,'approve',card)}));const reject=(window.RFLocale?.trackText||((x)=>x))(guildBtn('Отклонить',()=>decideProfile(a.id,'reject',card)));
   const selfBlocked=a.own&&entry.role!=='leader';
   const ownLeader=a.own&&entry.role==='leader';
   approve.disabled=selfBlocked||partial||(!manual&&!ownLeader);reject.disabled=selfBlocked;
   if(manual)card.append((window.RFLocale?.trackText||((x)=>x))(el('p','Ручной ввод · без скриншотов. Проверьте цифры; можно отклонить и попросить повторную заявку со снимками.','hint')));else if(partial)card.append((window.RFLocale?.trackText||((x)=>x))(el('p','К заявке приложены не все снимки. Отклоните и попросите повторную отправку.','hint')));else if(ownLeader)card.append((window.RFLocale?.trackText||((x)=>x))(el('p','Вы глава гильдии: можете подтвердить или отклонить свои данные сразу. Скриншоты можно открыть для сверки.','hint')));else if(!selfBlocked)card.append((window.RFLocale?.trackText||((x)=>x))(el('p','Для подтверждения откройте оба снимка. Отклонить заявку можно сразу.','hint')));
   const open=(window.RFLocale?.trackText||((x)=>x))(guildBtn('Посмотреть оба скриншота',async()=>{
    open.disabled=true;pics.replaceChildren((window.RFLocale?.trackText||((x)=>x))(el('p','Загрузка…','muted')));
    try{
     const [stats,hud]=await Promise.all(['stats','hud'].map(kind=>api('profileReviewImage',{token:token(),reviewId:a.id,kind})));
     if(who!==current||rev!==reviewRevision)return;
     pics.replaceChildren();
     for(const [caption,data] of [['Атрибуты',stats.image],['Уровень и мощь',hud.image]]){const fig=el('figure'),im=el('img');im.alt=caption;im.src='data:image/jpeg;base64,'+data;im.tabIndex=0;(window.RFLocale?window.RFLocale.setAttr(im,"title",'Нажмите для увеличения'):im.title='Нажмите для увеличения');im.onclick=()=>openZoom(im.src);im.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openZoom(im.src)}};fig.append(el('figcaption',caption),im);pics.append(fig)}
     if(!selfBlocked){approve.disabled=false;reject.disabled=false}
    }catch(e){if(who===current&&rev===reviewRevision){pics.replaceChildren(el('p','Снимки не загрузились: '+profileError(e)+' Нажмите повторно для просмотра.','message error'));open.disabled=false}}
   }));
   if(!manual&&!partial)actions.append(open);actions.append(approve,reject);if(selfBlocked)card.append((window.RFLocale?.trackText||((x)=>x))(el('p','Свою заявку офицер передаёт другому проверяющему.','hint')));
   card.append(pics,actions);list.append(card);
  }
 }catch(e){if(who===current&&rev===reviewRevision&&currentManagerRead('review',entry)){entry.backoff=Date.now()+45000;list.replaceChildren(el('p',profileError(e),'message error'))}}
}
async function decideProfile(id,decision,card){
 const who=current;const prev=[...card.querySelectorAll('button')].map(b=>[b,b.disabled]);for(const [b] of prev)b.disabled=true;message('Сохраняем решение…',false,'reviewMessage');
 try{const r=await api('profileDecide',{token:token(),reviewId:id,decision});if(who!==current)return;resetManagerReads('review');$('reviewsRefresh').disabled=false;await loadProfile();message(r.cleanupPending?'Подтверждено. Очистка снимков повторится.':decision==='approve'?'Данные подтверждены.':'Заявка отклонена. Подтверждённые данные не изменились.',false,'reviewMessage')}
 catch(e){if(who===current){message('Решение не сохранено: '+profileError(e),true,'reviewMessage');for(const [b,wasDisabled] of prev)b.disabled=wasDisabled}}
}
$('profileEditToggle').onclick=profileEditing;if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{$('profileEditToggle').setAttribute('aria-expanded',String(!$('profileForm').hidden))}).observe($('profileForm'),{attributes:true,attributeFilter:['hidden']});
$('profileRefresh').onclick=()=>{if(!profileBusy){clearProfileFiles();loadProfile()}};
$('statsFile').onchange=()=>selectScreenshot('stats');$('hudFile').onchange=()=>selectScreenshot('hud');
$('profileForm').onsubmit=submitProfile;
$('reviewsRefresh').onclick=()=>loadReviews(true);
$('profileWithdraw').onclick=async()=>{if(profileBusy||!profileData?.latest||profileDataOwner!==current)return;const who=current,rev=++profileRevision;profileSetBusy(true);try{const r=await api('profileWithdraw',{token:token(),reviewId:profileData.latest.id});if(who!==current||rev!==profileRevision)return;resetManagerReads('review');renderProfile({...r,guildRole:profileData.guildRole,guildName:profileData.guildName});message('Заявка отозвана.',false,'profileMessage')}catch(e){if(who===current&&rev===profileRevision)message(profileError(e),true,'profileMessage')}finally{if(who===current&&rev===profileRevision)profileSetBusy(false)}};
// A single live form moves beside its record; it is never cloned or detached during list repaint.
const rfInlineEditors=new Map();
function rfInlineState(id){
 let s=rfInlineEditors.get(id);if(s)return s;const form=$(id),parent=form?.parentNode;
 if(!form||!parent?.insertBefore)return null;const home=el('div',undefined,'rf-inline-home');parent.insertBefore(home,form);home.append(form);
 s={id,form,home,key:null,row:null,holder:null,root:null,baseline:null};rfInlineEditors.set(id,s);
 s.baseline=rfInlineSnapshot(s);return s;
}
function rfInlineSnapshot(s){return JSON.stringify(Array.from(s.form.querySelectorAll('input,select,textarea'),n=>[n.id||n.name||n.type,n.type==='checkbox'||n.type==='radio'?n.checked:n.type==='file'?Array.from(n.files||[],f=>[f.name,f.size,f.lastModified]):n.value]));}
function rfInlineDirty(s){const icon=s.id==='guildItemForm'?'itemIcon':s.id==='guildSkillForm'?'skillIcon':s.id==='professionForm'?'professionIcon':s.id==='raidCatalogForm'?'raidIcon':null;const st=icon&&iconEdits.get(icon);return s.baseline!==rfInlineSnapshot(s)||!!(st&&(st.changed||st.busy||st.error));}
async function rfInlineWarn(){const messages={ru:'Есть несохранённые изменения. Отбросить их и открыть другую запись?',en:'Discard unsaved changes and edit another record?',de:'Ungespeicherte Änderungen verwerfen und einen anderen Eintrag bearbeiten?',fr:'Abandonner les modifications non enregistrées et modifier une autre entrée ?'};return (await window.RFDialog.ask(messages[window.RFLocale?.language]||messages.ru));}
function rfInlinePark(s){if(!s)return;const row=s.row;const button=row?.querySelector?.('[data-rf-inline-edit]');button?.setAttribute('aria-expanded','false');if(s.form.parentNode!==s.home)s.home.append(s.form);s.holder?.remove();s.holder=null;s.row=null;}
function rfInlinePosition(s){const row=s?.row;if(!row?.isConnected)return null;const top=row.getBoundingClientRect().top,scroller=row.closest('.rf-catalog-admin-scroll');return {s,key:s.key,top,left:scroller?.scrollLeft??null,y:window.scrollY};}
function rfInlineRestore(p){if(!p)return;requestAnimationFrame(()=>{const row=rfInlineFind(p.s,p.key);if(row?.isConnected){const scroll=row.closest('.rf-catalog-admin-scroll');if(scroll&&p.left!==null)scroll.scrollLeft=p.left;window.scrollBy(0,row.getBoundingClientRect().top-p.top)}else window.scrollTo(window.scrollX,p.y)});}
function rfInlineFind(s,key){return Array.from(s.root?.querySelectorAll('[data-rf-inline-key]')||[]).find(n=>n.dataset.rfInlineKey===String(key))||null;}
function rfInlineAttach(s,row,focus=false){if(!s||!row?.parentNode?.insertBefore)return;rfInlinePark(s);let holder=el(row.tagName==='TR'?'tr':'div',undefined,'rf-inline-edit-row'),cell=holder;if(row.tagName==='TR'){cell=el('td',undefined,'rf-inline-edit-cell');cell.colSpan=row.cells.length;holder.append(cell)}row.parentNode.insertBefore(holder,row.nextSibling);cell.append(s.form);s.row=row;s.holder=holder;row.querySelector?.('[data-rf-inline-edit]')?.setAttribute('aria-expanded','true');if(focus){const field=s.form.querySelector('input:not([type=hidden]):not([type=file]):not([disabled]),select:not([disabled]),textarea:not([disabled])');field?.focus({preventScroll:true});const r=holder.getBoundingClientRect();if(r.top>window.innerHeight-80)holder.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'})}}
function rfInlineRow(row,key,button){row.dataset.rfInlineKey=String(key);if(button){button.dataset.rfInlineEdit='1';button.setAttribute('aria-expanded','false')}return row;}
async function rfInlineOpen(id,key,row,root,fill){const s=rfInlineState(id);if(!s){fill();return true}if(s.key===String(key)){if(s.row!==row)rfInlineAttach(s,row,true);return true}if(rfInlineDirty(s)&&!(await rfInlineWarn()))return false;rfInlinePark(s);fill();s.key=String(key);s.root=root;s.baseline=rfInlineSnapshot(s);rfInlineAttach(s,row,true);return true;}
function rfInlineBefore(id){const s=rfInlineEditors.get(id);if(s)rfInlinePark(s);}
function rfInlineAfter(id,root){const s=rfInlineEditors.get(id);if(!s||s.key===null)return;s.root=root;const row=rfInlineFind(s,s.key);if(row)rfInlineAttach(s,row);}
function rfInlineReset(id,restore=true){const s=rfInlineEditors.get(id);if(!s)return;const pos=restore?rfInlinePosition(s):null;rfInlinePark(s);s.key=null;s.baseline=rfInlineSnapshot(s);if(restore)rfInlineRestore(pos);}
function rfInlineStart(id){const s=rfInlineState(id);if(s)s.baseline=rfInlineSnapshot(s);}
function rfInlineSaving(id,run){const form=$(id);if(!form||form.inert)return Promise.resolve(false);form.inert=true;try{return Promise.resolve(run()).finally(()=>{form.inert=false})}catch(e){form.inert=false;throw e}}

// Guild catalogs and an auction placeholder.
let catalogData=null,catalogGuildId=null,catalogGuildRole=null,catalogRevision=0,catalogBusy=false,catalogRead=null,catalogDirty=false,catalogLastGood=0,catalogItemEdit=null,catalogSkillEdit=null;
const catalogMessages={ITEM_DELETE_UNCONFIRMED:'Не удалось подтвердить удаление. Обновите каталог и проверьте, остался ли предмет.',ITEM_IN_USE:'Предмет уже связан с экипировкой, заявками или историей добычи. Его можно архивировать, но нельзя удалить.',ITEM_DELETE_CHANGED:'Предмет изменился. Обновите каталог и попробуйте снова.',ITEM_DELETED:'Этот предмет ранее удалён. Создайте новый предмет вручную.',INVALID_MANUAL_ROSTER:'Выберите только действующих участников своей гильдии. Обновите состав.',SKILL_DELETED:'Этот навык ранее удалён. Создайте новый навык вручную, если хотите вернуть его без старых отметок.',NO_GUILD:'Вступите в гильдию, чтобы пользоваться каталогами.',INVALID_ICON:'Неверная иконка. Загрузите другое изображение.',INVALID_CATALOG:'Проверьте название, тип или выбранную запись.',CATALOG_EXISTS:'Такая запись уже существует.',FORBIDDEN:'Недостаточно прав.',RATE:'Слишком много изменений, попробуйте позже.',INVALID_DATE:'Проверьте начальную и конечную дату.'};
const RF_CATALOG_STATUS_IDS=['catalogOwnState','catalogGuildState','catalogManagerState','catalogAuctionState','catalogItemsState','manageLootState'];
function catalogStatusTarget(){if(activeDashboardTab==='character')return 'catalogOwnState';if(activeDashboardTab==='guild')return 'catalogGuildState';if(activeDashboardTab==='items')return 'catalogItemsState';if(activeDashboardTab==='auctions')return 'catalogAuctionState';if(activeDashboardTab==='manage')return manageChoice==='catalog'?'catalogManagerState':manageChoice==='loot'?'manageLootState':null;return null}
function catalogStatus(s,error=false,target=catalogStatusTarget()){if(!s){for(const id of RF_CATALOG_STATUS_IDS)message('',false,id);return}if(RF_CATALOG_STATUS_IDS.includes(target))message(s,error,target)}
function catalogResetForm(kind){iconReset(kind==='item'?'itemIcon':'skillIcon',null);
 if(kind==='item'){catalogItemEdit=null;for(const id of ['guildItemName','guildItemSlot','guildItemTier','guildItemDescription'])$(id).value='';(window.RFLocale?window.RFLocale.setText($('guildItemSubmit'),'Добавить предмет'):$('guildItemSubmit').textContent='Добавить предмет');$('guildItemReset').hidden=true;rfInlineReset('guildItemForm')}
 else{catalogSkillEdit=null;for(const id of ['guildSkillName','guildSkillDescription'])$(id).value='';$('guildSkillType').value='active';(window.RFLocale?window.RFLocale.setText($('guildSkillSubmit'),'Добавить навык'):$('guildSkillSubmit').textContent='Добавить навык');$('guildSkillReset').hidden=true;rfInlineReset('guildSkillForm')}
}
function catalogClear(){rfInlineBefore('guildItemForm');rfInlineBefore('guildSkillForm');auctionManualDraft.clear();auctionManualMembers=[];$('auctionManualRows').replaceChildren();rfClearEntityPreviews();eqClear();
 catalogRevision++;catalogData=null;catalogGuildId=null;catalogGuildRole=null;catalogRead=null;catalogDirty=false;catalogLastGood=0;catalogEquipmentState('');if(rankingGuildId)renderRanking();catalogBusy=false;$('ownSkillsPanel').hidden=true;$('guildSkillsOverview').hidden=true;$('guildCatalogManager').hidden=true;
 $('auctionSettingsForm').hidden=true;$('auctionEligibilitySummary').textContent='';for(const id of ['ownSkillsList','guildSkillsList','guildItemManagerList','guildSkillManagerList','catalogAuctionItems','auctionEligibilityRows'])$(id).replaceChildren();
 catalogResetForm('item');catalogResetForm('skill');catalogStatus('');
}
function catalogGuildSync(data){
 const m=data?.membership,active=current&&current.role!=='guest'&&m&&m.status!=='suspended';
 if(!active){catalogClear();if(current&&current.role!=='guest')catalogStatus('Вступите в гильдию, чтобы увидеть её каталог предметов.');return}
 if(catalogGuildId!==m.guildId||catalogGuildRole!==m.role){catalogClear();catalogGuildId=m.guildId;catalogGuildRole=m.role}
 loadCatalog(false);
}
// Catalog action pictograms. Native button semantics and existing handlers stay unchanged.
const RF_ACTION_PATHS={
 'Редактировать':['M4 20h4L20 8l-4-4L4 16v4z','M14 6l4 4'],
 'Изменить':['M4 20h4L20 8l-4-4L4 16v4z','M14 6l4 4'],
 'Архивировать':['M3 4h18v4H3z','M5 8v12h14V8','M12 10v6m-3-3 3 3 3-3'],
 'Восстановить':['M4 10a8 8 0 1 1 2 7','M4 4v6h6','M12 15V8m-3 3 3-3 3 3'],
 'Удалить':['M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7'],
 'У кого есть':['M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2','M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z','M17 11a4 4 0 0 0 0-8m3 18v-2a4 4 0 0 0-3-4'],
 'Блокировать':['M5 10h14v11H5z','M8 10V7a4 4 0 0 1 8 0v3','M12 14v3'],
 'Удалить в архив':['M3 4h18v4H3z','M5 8v12h14V8','M12 10v6m-3-3 3 3 3-3'],
 'Приостановить':['M8 5h3v14H8z','M14 5h3v14h-3z'],
 'Передать руководство':['M4 13l2-7 6 4 6-4 2 7z','M5 18h14m-3-3 3 3-3 3'],
 'Передать главенство':['M4 13l2-7 6 4 6-4 2 7z','M5 18h14m-3-3 3 3-3 3'],
 'Назначить офицером':['M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z','M12 8v7m-3.5-3.5h7'],
 'Снять с должности':['M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z','M8.5 11.5h7'],
};
function rfCatalogActionIcon(button,label,aria=label){
 const paths=Object.hasOwn(RF_ACTION_PATHS,label)?RF_ACTION_PATHS[label]:null;if(!paths)return (window.RFLocale?.trackText||((x)=>x))(button);
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(k,v);
 for(const d of paths){const p=document.createElementNS(ns,'path');p.setAttribute('d',d);svg.append(p)}
 button.replaceChildren(svg);button.classList.add('rf-icon-action');button.setAttribute('title',aria);button.setAttribute('aria-label',aria);if(window.RFLocale?.bindFormat&&typeof aria==='string'&&aria.startsWith(label)){const uiPrefix=aria.startsWith('Изменить гильдию · ')?'Изменить гильдию':aria==='У кого есть именно этот предмет'?aria:label;const parts=[['ui',uiPrefix],['raw',aria.slice(uiPrefix.length)]];window.RFLocale.bindFormat(button,'uiParts',parts,'title');window.RFLocale.bindFormat(button,'uiParts',parts,'aria-label')}button.dataset.catalogAction=label;
 if(['Удалить','Удалить в архив','Блокировать','Приостановить'].includes(label))button.classList.add('rf-icon-danger');
 return button;
}

function catalogButton(label,fn){const b=el('button',label,'compact');b.type='button';b.disabled=catalogBusy;b.onclick=fn;return rfCatalogActionIcon(b,label)}
// Keep the confirmation visible through the actual server response. No retry timer or new polling.
async function catalogDeleteItem(item){
 const who=current,gid=catalogGuildId,role=catalogGuildRole,dialog=window.RFDialog,tr=dialog.t;
 const same=()=>who===current&&gid===catalogGuildId&&role===catalogGuildRole&&role==='leader';
 const unknown=tr('Не удалось подтвердить удаление. Обновите каталог и проверьте, остался ли предмет.');
 if(!same())return;
 await dialog.task(tr('Удалить предмет «')+item.name+tr('»? Он исчезнет из каталога без возможности восстановления. Уже использованный предмет можно только архивировать.'),{
  confirmLabel:tr('Удалить'),pendingTitle:tr('Удаление предмета…'),pending:tr('Удаляем предмет. Дождитесь ответа сервера. Повторно нажимать не нужно.'),successTitle:tr('Предмет удалён.'),failureTitle:tr('Удаление не подтверждено'),closeLabel:tr('Закрыть'),unknown,
  run:async()=>{
   if(!same())return {ok:false,message:unknown};
   if(catalogBusy)return {ok:false,message:tr('Выполняется другое изменение каталога. Дождитесь его завершения и повторите удаление.')};
   const latest=catalogData?.items?.find(x=>x.id===item.id);
   if(!latest||latest.name!==item.name)return {ok:false,message:tr(catalogMessages.ITEM_DELETE_CHANGED)};
   const result={};const ok=await catalogMutate('guildItemDelete',{id:item.id,expectedName:item.name,confirm:true},'Предмет удалён.',undefined,result);
   if(!same())return {ok:false,message:unknown};
   if(ok&&Array.isArray(catalogData?.items)&&!catalogData.items.some(x=>x.id===item.id)&&window.RFItemDeleteRepaint?.(item.id)!==false){if(catalogItemEdit===item.id)catalogResetForm('item');return {ok:true,message:item.name+' — '+tr('Предмет удалён.')}}
   return {ok:false,message:result.code&&catalogMessages[result.code]?tr(catalogMessages[result.code]):unknown};
  }
 });
}
function catalogType(type){return type==='active'?'Активный':'Пассивный'}
function catalogEdit(kind,x){iconReset(kind==='item'?'itemIcon':'skillIcon',x.icon);
 if(kind==='item'){catalogItemEdit=x.id;$('guildItemName').value=x.name;$('guildItemSlot').value=x.slot||'';$('guildItemTier').value=x.tier||'';$('guildItemDescription').value=x.description||'';(window.RFLocale?window.RFLocale.setText($('guildItemSubmit'),'Сохранить предмет'):$('guildItemSubmit').textContent='Сохранить предмет');$('guildItemReset').hidden=false}
 else{catalogSkillEdit=x.id;$('guildSkillName').value=x.name;$('guildSkillType').value=x.type;$('guildSkillDescription').value=x.description||'';(window.RFLocale?window.RFLocale.setText($('guildSkillSubmit'),'Сохранить навык'):$('guildSkillSubmit').textContent='Сохранить навык');$('guildSkillReset').hidden=false}
}
// Compact display only: retain exact item IDs, full names, source and all stored data.
function rfItemDisplayData(item, records){
 const list=records||(typeof catalogData!=='undefined'?catalogData?.items:[])||[];
 const id=item?.id||item?.itemId,live=id?rfCatalogIndex(list)?.exact.get(id):null;
 if(!live)return item||{};
 const out={...live};for(const [k,v] of Object.entries(item||{}))if(v!==undefined&&v!==null&&v!=='')out[k]=v;
 return out;
}
function rfHeadSlotLabel_(label){const value=String(label||'');if(!rfHeadSectionsUi_())return value;const n=gearNorm(value).replace(/ё/g,'е');return ({торс:'Грудь',бедра:'Штаны',ноги:'Колени',серьги:'Серьга',расширение:'Привод',дефлектор:'Дифлектор'})[n]||value}
// Local category first, item second: same guild catalog and historical snapshot fallback.
function rfRollCategory(item){const x=item||{},matched=catalogData?.guildId===myGuild()?.guildId?(catalogData.items||[]).find(i=>String(i.id)===String(x.id)):null,path=String(x.categoryPath||matched?.categoryPath||'').trim();if(path)return {key:'path:'+path,label:path};const slot=String(x.slot||matched?.slot||'').trim();return slot?{key:'slot:'+slot,label:rfHeadSlotLabel_(slot)||slot}:{key:'none',label:'Без раздела'}}
function rfRollCategoryOptions(category,item,source,label,{all=false,selected=item.value,onCategory=()=>{}}={}){
 const byId=new Map(),groups=new Map();for(const x of source||[]){if(!x?.id)continue;const cat=rfRollCategory(x);if(!groups.has(cat.key))groups.set(cat.key,{label:cat.label,items:new Map()});groups.get(cat.key).items.set(String(x.id),x);if(!byId.has(String(x.id)))byId.set(String(x.id),cat.key)}
 const old=category.value,choice=selected&&byId.get(String(selected)),selectedCat=groups.has(old)?old:choice||'',blankLabel=all?'Все категории':'Выберите категорию';const option=(text,val,translate=false)=>{const o=el('option',text);o.value=val;if(translate)window.RFLocale?.trackText?.(o);return o};
 category.replaceChildren(option(blankLabel,'',true));for(const [key,g] of [...groups.entries()].sort((a,b)=>a[1].label.localeCompare(b[1].label,'ru',{numeric:true})))category.append(option(g.label+' ('+g.items.size+')',key));category.value=selectedCat;
 const entries=groups.get(category.value)?.items||new Map();item.replaceChildren(option(all?'Все предметы':'Выберите предмет','',true));for(const x of [...entries.values()].sort((a,b)=>label(a).localeCompare(label(b),'ru',{numeric:true})))item.append(option(label(x),String(x.id)));item.value=entries.has(String(selected))?String(selected):'';item.disabled=!category.value;category.disabled=!groups.size;
 category.onchange=()=>{item.value='';onCategory()};return [...entries.values()]
}
function rfRollHistoryFilter(categoryId,itemId,source,label,onChange){const category=$(categoryId),item=$(itemId);rfRollCategoryOptions(category,item,source,label,{all:true,onCategory:onChange});item.onchange=onChange;const selected=category.value,chosen=item.value;return x=>(!selected||rfRollCategory(x).key===selected)&&(!chosen||String(x?.id)===chosen)}
function rfItemType(item){const x=item||{},path=String(x.categoryPath||'').split(' / ').filter(Boolean);return rfHeadSlotLabel_(String(x.slot||path.at(-1)||x.slotLabel||'Предмет'))}
function rfItemColor(item){return rfItemColorInfo(item).label}
function rfItemBase(item){return [rfItemType(item),item?.tier,rfItemColor(item)].filter(Boolean).join(' · ')}
let rfItemVariantCache=new WeakMap();
function rfItemVariant(item,records){
 const list=records||(typeof catalogData!=='undefined'?catalogData?.items:[])||[],id=item?.id||item?.itemId;
 const isPrime=x=>x?.reference?.prime===true,prime=isPrime(item),key=x=>JSON.stringify([rfItemBase(x),isPrime(x)]);
 if(!id)return prime?'Прайм':'';
 let index=rfItemVariantCache.get(list);
 if(!index||index.length!==list.length){const groups=new Map();for(const x of list){const k=key(x);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}for(const peers of groups.values())peers.sort((a,b)=>String(a.id).localeCompare(String(b.id)));index={length:list.length,groups};rfItemVariantCache.set(list,index)}
 const peers=index.groups.get(key(item))||[],at=peers.findIndex(x=>x.id===id);
 return [prime?'Прайм':'',peers.length>1&&at>=0?'Вариант '+(at+1):''].filter(Boolean).join(' · ');
}
function rfItemShort(item,upgrade,records){
 const x=rfItemDisplayData(item,records);
 const type=rfItemType(x);return [type,...rfItemUniqueLabels(type,[x.tier,rfItemColor(item)]),upgrade!==undefined&&upgrade!==null&&upgrade!==''?'+'+upgrade:'',...rfItemVariant(x,records).split(' · ')].filter(Boolean).join(' · ');
}

// Display fields only: don't repeat whole words already present in the title.
function rfItemLabelTokens(text){return (String(text||'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').match(/[\p{L}\p{N}]+/gu)||[])}
function rfItemHasLabel(title,label){const hay=rfItemLabelTokens(title),needle=rfItemLabelTokens(label);return needle.length>0&&hay.some((_,i)=>needle.every((word,j)=>hay[i+j]===word))}
function rfItemUniqueLabels(title,labels){let shown=String(title||'');const out=[];for(const label of labels){if(!label||rfItemHasLabel(shown,label))continue;out.push(label);shown+=' · '+label}return out}
function rfItemFull(item,records){const x=rfItemDisplayData(item,records),name=x.name||rfItemType(x);return [name,...rfItemUniqueLabels(name,[x.slot,x.tier,rfItemColor(item),...rfItemVariant(x,records).split(' · ')])].join(' · ')}

// Real table semantics; confined to guild catalog manager lists.
function rfAdminTable(title,headers){
 const wrap=el('div',undefined,'rf-catalog-admin-scroll'),table=el('table',undefined,'rf-catalog-admin-table'),head=el('thead'),row=el('tr'),body=el('tbody');
 wrap.setAttribute('role','region');wrap.setAttribute('aria-label',title);wrap.setAttribute('tabindex','0');table.setAttribute('aria-label',title);if(['Тиры по цветам','Цвета и сила','Разделы каталога','Предметы','Навыки','Экипировка и правила аукционов','Сравнение по предмету','Каталог аукциона','Каталог предметов гильдии'].includes(title)){window.RFLocale?.trackAttr?.(wrap,'aria-label');window.RFLocale?.trackAttr?.(table,'aria-label')}else if(title.startsWith('Экипировка ')){const parts=[['ui','Экипировка'],['raw',title.slice('Экипировка'.length)]];rfResidualParts(wrap,parts,'aria-label');rfResidualParts(table,parts,'aria-label')}
 for(const label of headers){const th=(window.RFLocale?.trackText||((x)=>x))(el('th',label));th.setAttribute('scope','col');row.append(th)}head.append(row);table.append(head,body);wrap.append(table);
 return {wrap,body,columns:headers.length}
}
function rfAdminCell(row,...content){const cell=el('td');for(const x of content)if(x!==null&&x!==undefined)cell.append(typeof x==='string'||typeof x==='number'?el('span',String(x)):x);row.append(cell);return cell}
function rfAdminEmpty(table,text){const row=el('tr'),cell=rfAdminCell(row,(window.RFLocale?.trackText||((x)=>x))(el('span',text)));cell.setAttribute('colspan',String(table.columns));cell.className='muted';table.body.append(row)}
function rfAdminColor(label,hex){const box=el('span',undefined,'rf-admin-color');if(/^#[0-9a-f]{6}$/i.test(hex||'')){const sw=el('span',undefined,'game-ref-swatch');sw.style.backgroundColor=hex;sw.setAttribute('aria-hidden','true');box.append(sw)}box.append(rfItemColorTone(el('span',label||'Не указан'),hex));return box}
function rfAdminCatalogRow(kind,x){
 const item=kind==='item',row=el('tr');if(x.status==='archived')row.className='rf-admin-archived';
 // Reuse every existing management callback and any extension controls. No duplicate mutations.
 const card=catalogLine(kind,x,true);card.rfInlineRow=row;rfInlineRow(row,x.id,card.querySelector?.('[data-rf-inline-edit]'));const children=[...card.children],isClass=(n,k)=>String(n.className||'').split(/\s+/).includes(k),action=children.find(n=>isClass(n,'guild-actions'));
 const title=rfEntityTitle(x.name||rfItemShort(x),x,kind);title.setAttribute('title',x.name||'');const choice=item?title:el('span',undefined,'rf-admin-skill-pick');if(!item)choice.append(title);rfAdminCell(row,choice);if(!item)row.rfBulkEntry={node:row,cell:choice,name:x.name,action:'guildSkillDelete',payload:{id:x.id,confirm:true},after:()=>{if(catalogSkillEdit===x.id)catalogResetForm('skill')}};
 if(item){
  rfAdminCell(row,x.categoryPath||'Без раздела');rfAdminCell(row,rfHeadSlotLabel_(x.slot)||'—');rfAdminCell(row,rfItemLabelNode('span',x.tier||'—',x));
  const {label:color,hex}=rfItemColorInfo(x);
  rfAdminCell(row,rfAdminColor(color,hex));rfAdminCell(row,typeof x.baseDkp==='number'?x.baseDkp.toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP':'—');
 }else rfAdminCell(row,catalogType(x.type));
 rfAdminCell(row,x.status==='archived'?'Архив':'Активен');
 const extras=children.filter((n,i)=>i>0&&n!==action&&!isClass(n,'catalog-item-meta')&&!isClass(n,'catalog-item-color')&&!isClass(n,'item-base-price')&&!isClass(n,'guild-description'));
 const actions=el('div',undefined,'rf-admin-actions');if(action)actions.append(...[...action.children]);if(extras.length)actions.append(...extras);rfAdminCell(row,actions);
 return row
}
function rfAdminCatalogTable(kind,rows){
 const item=kind==='item',table=rfAdminTable(item?'Предметы':'Навыки',item?['Предмет','Раздел','Слот','Тир','Цвет','Цена','Статус','Действия']:['Навык','Тип','Статус','Действия']);
 if(rows.length)table.body.append(...rows);else rfAdminEmpty(table,item?'В выбранном разделе нет предметов.':'Нет навыков.');if(!item)rfBulkMount(table.wrap,'skills',rows.map(r=>r.rfBulkEntry).filter(Boolean),rfCatalogBulkOptions('Навыки исчезнут из каталога и отметок участников; история сохранится. Восстановить через архив нельзя.'));return table.wrap
}

// Public catalog rows reuse existing wish and owner actions, not duplicate mutation handlers.
function rfPublicItemTable(title,headers){const t=rfAdminTable(title,headers);t.wrap.className='rf-public-items-scroll';t.wrap.children[0].className='rf-public-items-table';return t}
function rfPublicCatalogRow(x,auctionFull=false){
 const card=catalogLine('item',x,false,auctionFull),parts=[...card.children],is=(n,c)=>String(n.className||'').split(/\s+/).includes(c),row=el('tr');
 const name=rfAdminCell(row,parts[0]);name.className='rf-public-item-name';name.setAttribute('title',x.name||'');
 const meta=parts.filter((n,i)=>i>0&&(is(n,'catalog-item-meta')||is(n,'catalog-item-color')));if(meta.length)name.append(...meta);
 rfAdminCell(row,x.categoryPath||'Без раздела');rfAdminCell(row,typeof x.baseDkp==='number'&&Number.isFinite(x.baseDkp)?x.baseDkp.toLocaleString('ru-RU',{maximumFractionDigits:2}):'—');
 const remaining=parts.filter((n,i)=>i>0&&!meta.includes(n)&&!is(n,'item-base-price')),owners=remaining.filter(n=>is(n,'item-owners-link')),wish=remaining.filter(n=>!owners.includes(n));
 const wishCell=rfAdminCell(row,...(wish.length?wish:['—']));wishCell.className='rf-public-item-wish';const ownerCell=rfAdminCell(row,...(owners.length?owners:['—']));ownerCell.className='rf-public-item-owner';return row
}
function rfPublicCatalogTable(title,rows){const t=rfPublicItemTable(title,['Предмет','Раздел','DKP','Хочу получить','Наличие']);if(rows.length)t.body.append(...rows);else rfAdminEmpty(t,'В выбранном разделе нет предметов.');return t.wrap}
function rfGearRelationText(r){const labels={lower:'Ниже целевого тира',equal:'Тот же тир',higher:'Выше целевого тира',different_category:'Другая ветка раздела',unknown:'Тир не определён'},strength={lower:'Цвет слабее',higher:'Цвет сильнее',equal:'Равная сила цвета',unknown:'Сила цвета не определена'};return [r.categoryPath,labels[r.tierRelation]||'Тир не определён',r.tierRelation==='equal'?(strength[r.strengthRelation]||'Сила цвета не определена'):''].filter(Boolean).join(' · ')}
// Display-only relation: the textual tier result, not a guild-supplied category, carries the semantic color.
function rfGearRelationNode(r){
 const node=el('span'),tone=r.tierRelation==='higher'?'is-present':r.tierRelation==='lower'?'is-missing':null;
 if(!tone){node.textContent=rfGearRelationText(r);window.RFLocale?.bindFormat?.(node,'auctionGearRelation',[r.categoryPath,r.tierRelation,r.strengthRelation]);return node}
 if(r.categoryPath){const path=el('span',String(r.categoryPath)+' · ');rfResidualParts(path,[['raw',String(r.categoryPath)+' · ']]);node.append(path)}
 const label=el('span',rfGearRelationText({...r,categoryPath:''}),'gear-status '+tone);window.RFLocale?.bindFormat?.(label,'auctionGearRelation',['',r.tierRelation,r.strengthRelation]);node.append(label);return node
}

function rfGuildGearTable(data,person){const t=rfPublicItemTable('Экипировка '+person.nickname,['Раздел / слот','Предмет','Наличие']);const seen=new Set();for(const [group,slots] of gearGroupOrder(data)){for(const slot of slots){if(seen.has(slot.key))continue;seen.add(slot.key);const pick=person.slots?.find(s=>s.key===slot.key),row=el('tr'),item=pick?.item;rfAdminCell(row,group+' · '+rfHeadSlotLabel_(slot.label||slot.key));const title=item?rfEntityTitle(rfItemShort(item,pick.upgrade,data.items),item):(window.RFLocale?.trackText||((x)=>x))(el('span',pick?.status==='empty'?'Пустой слот':'Не указано','muted'));rfAdminCell(row,title);const b=item?window.RFItemOwnersButton?.(item):null;rfAdminCell(row,b||'—');t.body.append(row)}}if(!seen.size)rfAdminEmpty(t,'Слоты не настроены.');return t.wrap}
function catalogLine(kind,x,manager=false,auctionFull=false){
 const item=kind==='item',c=el('article',undefined,'guild-card'+(item?' catalog-item-compact':'')),meta=item?(auctionFull?rfItemUniqueLabels(x.name,[rfHeadSlotLabel_(x.slot),x.tier,rfItemVariant(x)]).join(' · '):''):catalogType(x.type);
 c.append(rfEntityTitle((item&&!auctionFull?rfItemShort(x):x.name)+(x.status==='archived'?' · архив':''),x,kind));
 if(meta)c.append(item?rfItemLabelNode('p',meta,x,'muted catalog-item-meta'):el('p',meta,'muted catalog-item-meta'));
 // Item provenance and descriptions remain in the stored record and editing form.
 // Skill description/provenance stays in edit form; list cards are compact.
 if(item){
  const r=x.reference||{},{label,hex}=rfItemColorInfo(x);
  const p=el('p',undefined,'hint game-ref-color catalog-item-color');
  if(/^#[0-9A-Fa-f]{6}$/.test(hex)){const sw=el('span',undefined,'game-ref-swatch');sw.style.backgroundColor=hex;sw.setAttribute('aria-hidden','true');p.append(sw)}
  const shown=auctionFull?[x.name,meta].join(' · '):rfItemShort(x),details=rfItemUniqueLabels(shown,[label?'Цвет: '+label:'Цвет не указан',auctionFull?r.rarity:'',auctionFull&&r.prime===true&&!rfItemVariant(x).includes('Прайм')?'Prime':'']).filter(t=>!(label&&t==='Цвет: '+label&&rfItemHasLabel(shown,label)));if(details.length)p.append(rfItemLabelNode('span',details.join(' · '),x));if(p.children.length)c.append(p);
 }
 if(manager){const a=el('div',undefined,'guild-actions');
 const editButton=(window.RFLocale?.trackText||((x)=>x))(catalogButton('Редактировать',async ()=>{if(catalogBusy)return;(await rfInlineOpen(item?'guildItemForm':'guildSkillForm',x.id,c.rfInlineRow||c,$(item?'guildItemManagerList':'guildSkillManagerList'),()=>catalogEdit(kind,x)))}));editButton.dataset.rfInlineEdit='1';editButton.setAttribute('aria-expanded','false');a.append(editButton,(window.RFLocale?.trackText||((x)=>x))(catalogButton(x.status==='active'?'Архивировать':'Восстановить',()=>catalogMutate('guildCatalogStatus',{kind,id:x.id,active:x.status!=='active'},'Каталог обновлён.'))));
 if(item)a.append((window.RFLocale?.trackText||((x)=>x))(catalogButton('Удалить',()=>catalogDeleteItem(x))));
 if(!item)a.append((window.RFLocale?.trackText||((x)=>x))(catalogButton('Удалить',async()=>{if(!(await window.RFDialog.ask(window.RFDialog.t('Удалить навык «')+x.name+window.RFDialog.t('»? Он исчезнет из каталога и отметок участников. История сохранится; восстановить его через архив нельзя.'))))return;if(await catalogMutate('guildSkillDelete',{id:x.id,confirm:true},'Навык удалён.')){if(catalogSkillEdit===x.id)catalogResetForm('skill')}})));c.append(a)}
 return c;
}
let auctionManualDraft=new Set(),auctionManualMembers=[];
function auctionManualPaint(){const root=$('auctionManualRows');root.replaceChildren();for(const x of auctionManualMembers){const l=el('label',undefined,'catalog-skill-check'),c=el('input');c.type='checkbox';c.checked=auctionManualDraft.has(x.userId);c.onchange=()=>{if(c.checked)auctionManualDraft.add(x.userId);else auctionManualDraft.delete(x.userId);auctionManualCount()};l.append(c,el('span',x.nickname));root.append(l)}auctionManualCount()}
function auctionManualCount(){rfResidualParts($('auctionManualCount'),[['ui','Допущено: '],['raw',auctionManualDraft.size],['ui',' из '],['raw',auctionManualMembers.length],...(auctionManualDraft.size?[]:[['ui',' · Никто не сможет сделать новую ставку.']])])}
function auctionFields(){const mode=$('auctionMode').value,custom=mode!=='manual'&&$('auctionPeriod').value==='custom';$('auctionCustomDates').hidden=!custom;$('auctionFrom').required=custom;$('auctionTo').required=custom;$('auctionPeriod').disabled=mode==='manual';$('auctionMinimum').disabled=mode!=='threshold';$('auctionManualPanel').hidden=mode!=='manual';if(mode==='manual')auctionManualPaint()}
function renderAuctionRules(data){
 const s=data.auction,elig=data.eligibility;if(!s||!elig)return;
 auctionManualMembers=elig.rows.map(x=>({userId:x.userId,nickname:x.nickname}));auctionManualDraft=new Set((s.manualUserIds||[]).filter(id=>auctionManualMembers.some(x=>x.userId===id)));
 $('auctionSettingsForm').hidden=!['leader','officer'].includes(data.role);$('auctionMode').value=s.mode;$('auctionPeriod').value=s.period;$('auctionMinimum').value=s.minimum;$('auctionFrom').value=s.from||'';$('auctionTo').value=s.to||'';auctionFields();
 rfResidualParts($('auctionEligibilitySummary'),s.mode==='manual'?[['ui','Допуск: вручную'],['raw',' · '+auctionManualDraft.size],['ui',' из '],['raw',elig.rows.length],['ui',' участников']]:[...(s.mode==='everyone'?[['ui','Допуск: все участники']]:[['ui','Допуск: не менее '],['raw',s.minimum+'%']]),['raw',' · '+elig.from+' — '+elig.to],['ui',' · подтверждённых рейдов: '],['raw',elig.events]]);
 const list=$('auctionEligibilityRows');list.replaceChildren();
 const wrap=el('div',undefined,'auction-admission-scroll'),table=el('table',undefined,'auction-admission-table'),thead=el('thead'),header=el('tr'),body=el('tbody');(window.RFLocale?window.RFLocale.setAttr(table,'aria-label','Допуск по посещаемости'):table.setAttribute('aria-label','Допуск по посещаемости'));for(const h of ['Игрок','Допуск','%','Был','Пропустил','Уваж.','Неизв.','Вне состава'])header.append((window.RFLocale?.trackText||((x)=>x))(el('th',h)));thead.append(header);table.append(thead,body);wrap.append(table);list.append(wrap);
 for(const x of elig.rows){const tr=el('tr'),nick=el('td'),eligible=s.mode==='everyone'?true:x.eligible,status=eligible===true?'Допущен':eligible===false?'Не допущен':'Недостаточно данных',badge=el('span',eligible===true?'✓':eligible===false?'×':'—','auction-admission-status admission-'+(eligible===true?'yes':eligible===false?'no':'neutral'));if(window.RFLocale){window.RFLocale.setAttr(badge,'title',status);window.RFLocale.setAttr(badge,'aria-label',status)}else{badge.title=status;badge.setAttribute('aria-label',status)}nick.append(memberLink(x.nickname,x.userId));const cell=el('td');cell.append(badge);tr.append(nick,cell,el('td',x.percent==null?'—':x.percent+'%'),el('td',String(x.present??0),'admission-yes'),el('td',String(x.absent??0),'admission-no'),el('td',String(x.excused??0),'admission-excused'),el('td',String(x.unknown??0),'admission-neutral'),el('td',String(x.notInRoster??0),'admission-neutral'));body.append(tr)}
 if(!elig.rows.length){const tr=el('tr'),cell=(window.RFLocale?.trackText||((x)=>x))(el('td','Нет участников.'));cell.colSpan=8;tr.append(cell);body.append(tr)}
}
// Wire format v1: only selected comparison's complete rows are materialized.
// Legacy/full catalog responses need no transformation.
function rfUnpackCatalogReports(data){
 const eq=data?.equipment,e=eq?.reportEncoding;if(!e)return data;
 if(e.version!==1||!Array.isArray(e.keys)||!Array.isArray(e.values)||!Array.isArray(e.rows)||!Array.isArray(eq.reports))throw Error('Invalid catalog report encoding');
 const own=(array,i)=>Number.isInteger(i)&&i>=0&&i<array.length;
 if(e.keys.some(k=>typeof k!=='string'||['__proto__','prototype','constructor'].includes(k))||new Set(e.keys).size!==e.keys.length)throw Error('Invalid catalog report keys');
 for(const t of e.rows)if(!Array.isArray(t)||t.length!==e.keys.length||t.some(i=>i!==-1&&!own(e.values,i)))throw Error('Invalid catalog row');
 // Validate all report indexes up front; decode only when a consumer accesses rows.
 for(const report of eq.reports){if(!Array.isArray(report.rowRefs)||report.rowRefs.some(i=>!own(e.rows,i)))throw Error('Invalid report references')}
 for(const report of eq.reports){const refs=report.rowRefs;delete report.rowRefs;
  Object.defineProperty(report,'rows',{enumerable:true,configurable:true,get(){
   const materialized=refs.map(i=>{const row={};e.rows[i].forEach((value,k)=>{if(value!==-1){const raw=e.values[value];row[e.keys[k]]=raw&&typeof raw==='object'?JSON.parse(JSON.stringify(raw)):raw}});return row});
   Object.defineProperty(report,'rows',{enumerable:true,writable:true,configurable:true,value:materialized});return materialized;
  }});
 }
 delete eq.reportEncoding;return data;
}

function renderCatalog(data){
 const choices=$('guildItemSlotChoices');if(choices){choices.replaceChildren();for(const slot of data.inventoryLayout?.available?.slots||[]){if(slot.status==='archived')continue;const o=el('option');o.value=slot.slotName||slot.label;o.textContent=slot.label;choices.append(o)}}
 rfUnpackCatalogReports(data);
 catalogDirty=false;catalogLastGood=Date.now();catalogEquipmentState('');rfItemVariantCache=new WeakMap();rfCatalogLookupCache=new WeakMap();
 catalogData=data;if(rankingGuildId)renderRanking();renderAuctionRules(data);eqRender(data);$('ownSkillsPanel').hidden=false;$('guildSkillsOverview').hidden=false;$('guildCatalogManager').hidden=data.role!=='leader';
 const items=$('catalogAuctionItems'),own=$('ownSkillsList'),overview=$('guildSkillsList'),itemList=$('guildItemManagerList'),skillList=$('guildSkillManagerList');
 rfInlineBefore('guildItemForm');rfInlineBefore('guildSkillForm');for(const x of [items,own,overview,itemList,skillList])x.replaceChildren();
 const activeItems=data.items.filter(x=>x.status==='active'),activeSkills=data.skills.filter(x=>x.status==='active');
 if(!window.RFCatalogTreeOwnsLists)items.append(rfPublicCatalogTable('Каталог аукциона',activeItems.map(x=>rfPublicCatalogRow(x,true))))
 const my=new Set(data.own);for(const type of ['active','passive']){
  own.append((window.RFLocale?.trackText||((x)=>x))(el('h4',type==='active'?'Активные':'Пассивные')));overview.append((window.RFLocale?.trackText||((x)=>x))(el('h4',type==='active'?'Активные':'Пассивные')));
  const group=activeSkills.filter(x=>x.type===type);if(!group.length){own.append((window.RFLocale?.trackText||((x)=>x))(el('p','Пока нет навыков.','muted')));overview.append((window.RFLocale?.trackText||((x)=>x))(el('p','Пока нет навыков.','muted')));continue}
  for(const s of group){
   const label=el('label',undefined,'catalog-skill-check'),box=el('input');box.type='checkbox';box.checked=my.has(s.id);box.disabled=catalogBusy;
   box.onchange=async()=>{const expected=box.checked;if(!await catalogMutate('guildSkillMark',{id:s.id,have:expected},'Навык сохранён.'))box.checked=!expected};
   label.append(box);label.append(rfEntityIcon(s,'skill'));label.append(el('span',s.name));own.append(label);
   const yes=data.members.filter(m=>m.have.includes(s.id)),no=data.members.filter(m=>!m.have.includes(s.id));
   const c=el('article',undefined,'guild-card');c.append(rfEntityTitle(s.name+' · '+yes.length+' из '+data.members.length,s,'skill'),memberListLinks('Есть: ',yes),memberListLinks('Нет: ',no));overview.append(c);
  }
 }
 if(data.role==='leader'){
  if(!window.RFCatalogTreeOwnsLists)itemList.append(rfAdminCatalogTable('item',data.items.map(x=>rfAdminCatalogRow('item',x))));
  skillList.append(rfAdminCatalogTable('skill',data.skills.map(x=>rfAdminCatalogRow('skill',x))));rfInlineAfter('guildItemForm',itemList);rfInlineAfter('guildSkillForm',skillList);
 }
}
// Keep the confirmed in-memory snapshot for this login/guild/role. No time-based
// polling or persistent storage. Explicit reloads and successful mutations replace it.
function catalogEquipmentState(text='',error=false){const n=$('equipmentLoadStatus');if(!n)return;message(text,error,'equipmentLoadStatus');n.hidden=!text}
function loadCatalog(force=true,allowAgeRefresh=false){
 if(!current||current.role==='guest'||!catalogGuildId||catalogBusy)return Promise.resolve(false);
 const who=current,id=catalogGuildId,role=catalogGuildRole;
 if(catalogRead&&catalogRead.who===who&&catalogRead.id===id&&catalogRead.role===role&&catalogRead.rev===catalogRevision)return catalogRead.promise;
 if(!force&&catalogData&&!catalogDirty&&(!allowAgeRefresh||Date.now()-catalogLastGood<180000))return Promise.resolve(true);
 const rev=++catalogRevision,read={who,id,role,rev,promise:null},valid=()=>who===current&&id===catalogGuildId&&role===catalogGuildRole&&rev===catalogRevision;
 catalogRead=read;if(!catalogData)$('ownEquipmentPanel').hidden=false;
 catalogEquipmentState(catalogData?'Обновляем экипировку…':'Загрузка экипировки…');
 read.promise=(async()=>{try{const x=await api('guildCatalog',{token:token(),guildId:id,compactReports:1});if(!valid())return false;
  if(x.guildId!==id||x.role!==role)throw err('FORBIDDEN');
  renderCatalog(x);catalogStatus('');return true
 }catch(e){if(valid()){const why=catalogMessages[e?.code]||failure(e);if(['NO_GUILD','FORBIDDEN','EXPIRED'].includes(e?.code)){catalogClear();catalogStatus(why,true);return false}
  catalogStatus(why,true);catalogEquipmentState(catalogData?'Не удалось обновить. Показаны ранее загруженные данные. Нажмите ↻.':'Не удалось загрузить экипировку. Нажмите ↻.',true)}return false
 }finally{if(catalogRead===read)catalogRead=null}})();return read.promise
}
// Actions outside catalogMutate which can change guild eligibility, roster or
// item ownership. A refresh is event-driven, not a periodic background request.
const RF_CATALOG_AFTER_WRITES=new Set(['profileDecide','profileSubmit','raidDecide','raidCorrectionApply','auctionConfirm','auctionCancel','auctionCorrectionApply','diceDeliver','diceCancel','diceCorrectionApply','guildDirectAward','guildDirectAwardCreate','guildDirectAwardRetry','guildOfficer','guildDecide','kickVote','guildAbsenceDeclare','guildAbsenceCancel','guildAbsenceSettingsSave','characterStatDecide','raidLootDistribute']);
function catalogAfterWrite(action,who){
 if(who!==current||!catalogGuildId||!catalogData||!RF_CATALOG_AFTER_WRITES.has(action))return;
 catalogDirty=true;if(catalogBusy)return;
 catalogRevision++;const id=catalogGuildId,role=catalogGuildRole;
 setTimeout(()=>{if(who===current&&id===catalogGuildId&&role===catalogGuildRole&&catalogDirty)loadCatalog(false)},0);
}
async function catalogMutate(action,payload,success,clearKind,outcome){
 if(catalogBusy||!current||!catalogGuildId)return false;const who=current,id=catalogGuildId,rev=++catalogRevision;catalogBusy=true;const statusTarget=catalogStatusTarget();
 try{let x=await api(action,{...payload,token:token(),guildId:id,compactReports:1});if(who!==current||id!==catalogGuildId||rev!==catalogRevision)return false;
  if(action==='guildItemDelete'){
   const validView=v=>v?.guildId===id&&v.role===catalogGuildRole&&Array.isArray(v.items),absent=v=>validView(v)&&!v.items.some(i=>i.id===payload.id);
   if(x.deletedItemId!==payload.id||!absent(x))throw err('ITEM_DELETE_UNCONFIRMED');
   // The server has verified its tombstone; immediately paint the returned snapshot, then independently verify once.
   catalogBusy=false;renderCatalog(x);window.RFItemDeleteRepaint?.(payload.id);catalogBusy=true;
   const verified=await api('guildCatalog',{token:token(),guildId:id,compactReports:1});
   if(who!==current||id!==catalogGuildId||rev!==catalogRevision)return false;
   if(!validView(verified))throw err('FORBIDDEN');
   catalogBusy=false;renderCatalog(verified);catalogBusy=true;
   if(!absent(verified))throw err('ITEM_DELETE_UNCONFIRMED');
   x=verified;
  }
  catalogBusy=false;if(clearKind)catalogResetForm(clearKind);if(action!=='guildItemDelete')renderCatalog(x);catalogStatus(success,false,statusTarget);return true}
 catch(e){if(outcome)outcome.code=e?.code;if(who===current&&id===catalogGuildId&&rev===catalogRevision){catalogStatus(catalogMessages[e?.code]||failure(e),true,statusTarget);if(['NO_GUILD','FORBIDDEN'].includes(e?.code)){catalogClear();catalogStatus(catalogMessages[e.code],true,statusTarget)}}return false}
 finally{if(who===current&&id===catalogGuildId&&rev===catalogRevision){catalogBusy=false;if(catalogDirty)loadCatalog(false)}}
}
for(const id of ['catalogOwnRefresh','catalogGuildRefresh','catalogManagerRefresh','catalogAuctionRefresh'])$(id).onclick=()=>loadCatalog();
rfInlineStart('guildItemForm');rfInlineStart('guildSkillForm');rfInlineStart('raidCatalogForm');$('guildItemReset').onclick=()=>catalogResetForm('item');$('guildSkillReset').onclick=()=>catalogResetForm('skill');
$('guildItemForm').onsubmit=e=>{e.preventDefault();const ic=iconPayload('itemIcon');if(!ic)return;return rfInlineSaving('guildItemForm',()=>catalogMutate('guildItemSave',{...ic,id:catalogItemEdit||undefined,name:$('guildItemName').value,slot:$('guildItemSlot').value,tier:$('guildItemTier').value,description:$('guildItemDescription').value},'Предмет сохранён.','item'))};
$('guildSkillForm').onsubmit=e=>{e.preventDefault();const ic=iconPayload('skillIcon');if(!ic)return;return rfInlineSaving('guildSkillForm',()=>catalogMutate('guildSkillSave',{...ic,id:catalogSkillEdit||undefined,name:$('guildSkillName').value,type:$('guildSkillType').value,description:$('guildSkillDescription').value},'Навык сохранён.','skill'))};

$('auctionMode').onchange=auctionFields;$('auctionPeriod').onchange=auctionFields;
$('auctionManualAll').onclick=()=>{auctionManualDraft=new Set(auctionManualMembers.map(x=>x.userId));auctionManualPaint()};$('auctionManualNone').onclick=()=>{auctionManualDraft.clear();auctionManualPaint()};
$('auctionSettingsForm').onsubmit=async e=>{e.preventDefault();const mode=$('auctionMode').value;if(mode==='manual'&&!auctionManualDraft.size&&!(await window.RFDialog.ask(window.RFDialog.t('Сохранить пустой список? Никто не сможет сделать новую ставку.'))))return;catalogMutate('guildAuctionSettingsSave',{mode,period:$('auctionPeriod').value,minimum:Number($('auctionMinimum').value),from:$('auctionFrom').value,to:$('auctionTo').value,...(mode==='manual'?{manualUserIds:[...auctionManualDraft]}:{})},'Настройки допуска сохранены.')};

let eqCurrent=null,eqTarget=null;
function eqClear(){gearGridClear();gearAutoClear();eqCurrent=null;eqTarget=null;$('guildGearOverview').hidden=true;for(const id of ['guildGearCatalog','guildGearTarget','guildGearReport','guildGearMembers'])$(id).replaceChildren();$('guildGearSummary').textContent='';$('ownEquipmentPanel').hidden=true;$('auctionEquipmentPanel').hidden=true;$('ownEquipmentRows').replaceChildren();$('equipmentReportRows').replaceChildren();$('equipmentTarget').replaceChildren()}
function eqOption(value,label){const x=el('option',label);x.value=value;return x}
function eqLabel(row){return row.status==='same'?'Тот же слот и тир':row.status==='different'?'Другой тир':row.status==='missing'?'Слот пуст':'Не указано'}
function eqRenderReport(){
 const data=eqCurrent;if(!data)return;const target=$('equipmentTarget').value;rfBindEntityPreview($('equipmentTarget'),id=>data.items.find(x=>x.id===id));const report=data.equipment.reports.find(x=>x.itemId===target),list=$('equipmentReportRows');list.replaceChildren();eqTarget=target;
 $('equipmentPrioritySave').hidden=!(report&&data.role==='leader');if(!report){(window.RFLocale?window.RFLocale.setText($('equipmentReportSummary'),'Добавьте в каталог предмет с тиром и слотом.'):$('equipmentReportSummary').textContent='Добавьте в каталог предмет с тиром и слотом.');return}
 const counts=[report.rows.filter(x=>x.status==='same').length,report.rows.filter(x=>['different','missing'].includes(x.status)).length,report.rows.filter(x=>x.status==='unknown').length];if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('equipmentReportSummary'),'auctionGearCounts',counts);else $('equipmentReportSummary').textContent='Тот же тир: '+counts[0]+' · Другой тир или пустой слот: '+counts[1]+' · Не указано: '+counts[2];
 const t=rfPublicItemTable('Экипировка и правила аукционов',['Игрок','Надето','Сравнение','Фильтр владения','Коэфф.','Выдачи','Приоритет']);
 for(const r of report.rows){const row=el('tr'),selected=report.priority.includes(r.userId),rule=data.equipment.controls;rfAdminCell(row,memberLink(r.nickname,r.userId));rfAdminCell(row,r.item?rfEntityTitle(rfItemShort(r.item,r.upgrade),r.item):'—');const info=el('div'),badge=el('strong',eqLabel(r));if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(badge,'auctionGearStatus',[r.status]);info.append(badge);if(r.item){const detail=el('p',rfGearRelationText(r),'hint');if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(detail,'auctionGearRelation',[r.categoryPath,r.tierRelation,r.strengthRelation]);info.append(detail)}rfAdminCell(row,info);rfAdminCell(row,rule.excludeSame&&r.status==='same'?(window.RFLocale?.trackText||((x)=>x))(el('span','Не допущен','gear-status is-missing')):'—');rfAdminCell(row,'×'+r.nextMultiplier);rfAdminCell(row,String(r.completedAwards));
  if(data.role==='leader'){const box=el('input');box.type='checkbox';box.dataset.priorityUser=r.userId;box.checked=selected;rfResidualParts(box,[['ui','Приоритет'],['raw',' '+r.nickname]],'aria-label');rfAdminCell(row,box,selected&&!rule.priorityEnabled?(window.RFLocale?.trackText||((x)=>x))(el('span',' (выкл.)','hint')):null)}else rfAdminCell(row,rule.priorityEnabled&&selected?(window.RFLocale?.trackText||((x)=>x))(el('span','Да')):'—');t.body.append(row)}if(!report.rows.length)rfAdminEmpty(t,'Нет участников.');list.append(t.wrap)
}
// Display-only grouping: one existing slot key always has one editor, even with multiple categories.
const RF_GEAR_GROUP_ORDER=['Оружие','Броня','Бижутерия и аксессуары','Модули','Биокостюмы','Роверы'];
function gearNorm(x){return String(x||'').normalize('NFKC').trim().toLowerCase().replace(/ё/g,'е')}
function rfHeadSectionsUi_(){return gearNorm(myGuild()?.name)==='headhunters'}
function gearKnownGroup(text){
 const n=gearNorm(text);
 if(rfHeadSectionsUi_()){
  if(['шея','грудь','штаны','колени','руки'].includes(n))return 'Броня';
  if(['венец','серьга','ожерелье','браслет','кольцо'].includes(n))return 'Бижутерия и аксессуары';
  if(['привод','звездочет','дифлектор','дефлектор'].includes(n))return 'Модули';
  if(n==='биокостюм')return 'Биокостюмы';if(n==='ровер')return 'Роверы';
 }
 
 if(/^(оружие|вооружение|weapon|weapons)(\b|\s|$)/i.test(n))return 'Оружие';
 if(/^(броня|armor|armour|доспехи)(\b|\s|$)/i.test(n))return 'Броня';
 if(/^(бижутерия|аксессуар\S*|accessor\w*|jewelry|jewellery)(\b|\s|$)/i.test(n)||n==='бижутерия и аксессуары')return 'Бижутерия и аксессуары';
 if(/^(модул\S*|modules?)(\s|$)/i.test(n))return 'Модули';
 if(/^(биокостюм\S*|biosuits?|биосюит\S*)(\s|$)/i.test(n))return 'Биокостюмы';
 if(/^(ровер\S*|rovers?)(\s|$)/i.test(n))return 'Роверы';
 return '';
}
function gearSlotFallback(label){
 const n=gearNorm(label),known=gearKnownGroup(n);if(known)return known;
 if(/^(шея|торс|ноги|колени|голова|шлем|плечи|локти|руки|перчатки|кисти|пояс|ботинки|ступни|обувь|грудь|нагрудник|поножи|chest|head|legs|neck armor)(\s|$)/i.test(n))return 'Броня';
 if(/^(кольц\S*|серьг\S*|браслет\S*|ожерель\S*|амулет\S*|кулон\S*|ring|earring|necklace|bracelet)(\s|$)/i.test(n))return 'Бижутерия и аксессуары';
 if(/^(меч\S*|пушк\S*|винтовк\S*|пистолет\S*|посох\S*|клинок\S*|двуруч\S*|щит\S*)(\s|$)/i.test(n))return 'Оружие';
 return 'Другие слоты';
}
function gearGroup(slot,items){
 const names=new Set();
 for(const x of items){const path=String(x.categoryPath||'').split(' / ').map(s=>s.trim()).filter(Boolean);if(path.length){const match=path.map(gearKnownGroup).find(Boolean);names.add(match||path[0])}}
 if(names.size===1)return [...names][0];
 if(names.size>1)return 'Несколько категорий';
 return gearSlotFallback(slot.label||slot.key);
}
function gearGroupRank(n){const p=RF_GEAR_GROUP_ORDER.indexOf(n);return p<0?(n==='Несколько категорий'?98:n==='Другие слоты'?99:50):p}
function gearGroupOrder(data){
 const map=new Map(),seen=new Set();for(const slot of data.equipment.slots){if(seen.has(slot.key))continue;seen.add(slot.key);const items=data.items.filter(x=>gearNorm(x.slot)===gearNorm(slot.key)),active=items.filter(x=>x.status==='active');const group=gearGroup(slot,active.length?active:items);if(!map.has(group))map.set(group,[]);map.get(group).push(slot)}
 return [...map.entries()].sort((a,b)=>gearGroupRank(a[0])-gearGroupRank(b[0])||a[0].localeCompare(b[0],'ru'));
}
function gearSourceColor(node,item){
 node.replaceChildren();const r=item?.reference;if(!r){node.hidden=true;return}
 node.hidden=false;if(/^#[0-9a-f]{6}$/i.test(r.colorHex||'')){const sw=el('span',undefined,'gear-source-swatch');sw.style.backgroundColor=r.colorHex;sw.setAttribute('aria-hidden','true');node.append(sw)}
 node.append(el('span','Цвет игры: '+(r.colorLabel||r.colorHex||'не подтверждён')+(!r.colorHex&&r.colorLabel?' · оттенок не подтверждён':'')));
}

// Display/session-scoped autosave queue. Only the exact existing guildEquipmentSave payload is sent.
const gearAutoDrafts=new Map(),gearAutoUI=new Map();
let gearAutoScope=null,gearAutoEpoch=0,gearAutoRunning=false,gearAutoWake=null;
function gearAutoIdentity(){return current&&catalogGuildId?{who:current,gid:catalogGuildId}:null}
function gearAutoSame(a,b){return !!a&&!!b&&a.who===b.who&&a.gid===b.gid}
function gearAutoClear(){
 gearAutoEpoch++;gearAutoScope=null;gearAutoRunning=false;
 if(gearAutoWake!==null)clearTimeout(gearAutoWake);gearAutoWake=null;
 for(const d of gearAutoDrafts.values())if(d.timer!==null)clearTimeout(d.timer);
 gearAutoDrafts.clear();gearAutoUI.clear();
}
function gearAutoSync(){const n=gearAutoIdentity();if(!gearAutoSame(n,gearAutoScope)){gearAutoClear();gearAutoScope=n}return n}
function gearAutoPaint(key,done=false){
 const u=gearAutoUI.get(key);if(!u)return;
 const d=gearAutoDrafts.get(key),state=d?.state;
 if(window.RFEquipmentReviewPaint?.(u,key,d,done))return;
 (window.RFLocale?window.RFLocale.setText(u.status,done?'Сохранено':state==='invalid'?'Введите заточку от 0 до 999 целым числом.':state==='error'?'Не сохранено. Повторите попытку.':state==='saving'?'Сохраняем…':d?'Ожидает сохранения…':'Сохраняется автоматически'):u.status.textContent=done?'Сохранено':state==='invalid'?'Введите заточку от 0 до 999 целым числом.':state==='error'?'Не сохранено. Повторите попытку.':state==='saving'?'Сохраняем…':d?'Ожидает сохранения…':'Сохраняется автоматически');
 u.status.classList.toggle('error',state==='error'||state==='invalid');u.retry.hidden=state!=='error';
}
function gearAutoSchedule(delay=0){
 if(gearAutoWake!==null)return;const epoch=gearAutoEpoch;
 gearAutoWake=setTimeout(()=>{if(epoch!==gearAutoEpoch)return;gearAutoWake=null;gearAutoPump()},delay);
}
async function gearAutoPump(){
 if(gearAutoRunning||!gearAutoSame(gearAutoScope,gearAutoIdentity()))return;
 const d=[...gearAutoDrafts.values()].find(x=>x.state==='ready');if(!d)return;
 if(catalogBusy){gearAutoSchedule(80);return}
 const epoch=gearAutoEpoch,scope=gearAutoScope;gearAutoRunning=true;d.state='saving';gearAutoPaint(d.key);
 let ok=false;try{ok=await catalogMutate('guildEquipmentSave',d.payload,'Статус изменения экипировки обновлён.')}catch{}
 if(epoch!==gearAutoEpoch||!gearAutoSame(scope,gearAutoIdentity()))return;
 gearAutoRunning=false;
 if(gearAutoDrafts.get(d.key)===d){if(ok){gearAutoDrafts.delete(d.key);gearAutoPaint(d.key,true)}else{d.state='error';gearAutoPaint(d.key)}}
 gearAutoSchedule();
}
function gearAutoChange(key,select,upgrade,delay){
 if(!gearAutoSync())return;const old=gearAutoDrafts.get(key);if(old?.timer!=null)clearTimeout(old.timer);
 const v=select.value,status=['unknown','empty'].includes(v)?v:'equipped',raw=upgrade.value;
 const valid=upgrade.disabled||raw===''||(upgrade.checkValidity()&&Number.isInteger(Number(raw))&&Number(raw)>=0&&Number(raw)<=999);
 const d={key,value:v,rawUpgrade:raw,payload:valid?{slot:key,status,itemId:v,upgrade:upgrade.disabled||raw===''?null:Number(raw),requestKey:window.RFEquipmentReviewRequestKey?.()}:null,state:valid?(delay?'waiting':'ready'):'invalid',timer:null};
 gearAutoDrafts.set(key,d);gearAutoPaint(key);
 if(!valid)return;
 if(delay){const epoch=gearAutoEpoch;d.timer=setTimeout(()=>{if(epoch!==gearAutoEpoch||gearAutoDrafts.get(key)!==d)return;d.timer=null;d.state='ready';gearAutoSchedule()},delay)}
 else gearAutoSchedule();
}
function gearAutoBlur(key){const d=gearAutoDrafts.get(key);if(d?.state==='waiting'){if(d.timer!==null)clearTimeout(d.timer);d.timer=null;d.state='ready';gearAutoSchedule()}}
function gearAutoAttach(key,select,upgrade,sourceColor,data){
 const attached=gearAutoSync(),epoch=gearAutoEpoch,alive=()=>epoch===gearAutoEpoch&&gearAutoSame(attached,gearAutoIdentity())&&gearAutoUI.get(key)?.status===status;const draft=gearAutoDrafts.get(key),status=el('p',undefined,'hint gear-autosave-status'),retry=(window.RFLocale?.trackText||((x)=>x))(el('button','Повторить сохранение','compact gear-autosave-retry'));status.setAttribute('role','status');status.setAttribute('aria-live','polite');retry.type='button';retry.hidden=true;
 if(!draft)window.RFEquipmentReviewApplyPending?.(key,select,upgrade,data);
 if(draft){if(![...select.children].some(o=>o.value===draft.value)){const o=(window.RFLocale?.trackText||((x)=>x))(eqOption(draft.value,'Выбранный предмет недоступен'));o.disabled=true;select.append(o)}select.value=draft.value;upgrade.value=draft.rawUpgrade}
 const updateVisual=()=>{upgrade.disabled=['unknown','empty'].includes(select.value);if(upgrade.disabled)upgrade.value='';gearSourceColor(sourceColor,data.items.find(x=>x.id===select.value))};updateVisual();
 gearAutoUI.set(key,{status,retry});
 select.onchange=()=>{if(!alive())return;updateVisual();gearAutoChange(key,select,upgrade,0)};
 upgrade.oninput=()=>{if(alive())gearAutoChange(key,select,upgrade,500)};upgrade.onblur=()=>{if(alive())gearAutoBlur(key)};
 retry.onclick=()=>{if(!alive())return;const d=gearAutoDrafts.get(key);if(d?.state==='error'){d.state='ready';gearAutoPaint(key);gearAutoSchedule()}};
 gearAutoPaint(key);return [status,retry];
}

// Inventory arrangement only. Actual slot keys, controls and autosave remain unchanged.
// Display-only inventory: the catalog defines every real slot. No new equipment semantics.
let gearGridOpenKey=null,gearGridScope=null,gearGridActiveTab=null,gearGridPage=0;
const gearGridTiles=new Map();
function gearGridClear(){gearGridOpenKey=null;gearGridScope=null;gearGridActiveTab=null;gearGridPage=0;gearGridTiles.clear();const side=$('rfEquipmentSpecials');if(side){side.replaceChildren();side.hidden=true}}
function gearGridArea(slot,group){
 const n=gearNorm(slot.label||slot.key);
 if(group==='Биокостюмы')return 'biosuit';if(group==='Роверы')return 'rover';
 if(group==='Оружие')return 'weapon';if(group==='Бижутерия и аксессуары')return 'accessory';if(group==='Модули')return 'module';
 if(group==='Броня'){
  if(/^(голов|шлем|каск|head|helmet)/i.test(n))return 'head';
  if(/^(торс|груд|нагруд|chest|body|torso|верх)/i.test(n))return 'torso';
  if(/^(ноги|колен|бедр|понож|штан|брюк|legs|pants|trousers|ниж)/i.test(n))return 'legs';
  if(/^(ботин|ступ|обув|сапог|boots|feet)/i.test(n))return 'boots';
  if(/^(рук|локт|перчат|кист|arms|glove|hand)/i.test(n))return 'arms';
  if(/^(шея|плеч|neck|shoulder)/i.test(n))return 'neck';
 }
 return 'other';
}
function gearGridGroups(data){
 const groups=new Map(),seen=new Set();for(const [group,slots] of gearGroupOrder(data)){for(const slot of slots){if(seen.has(slot.key))continue;seen.add(slot.key);const area=gearGridArea(slot,group);if(!groups.has(area))groups.set(area,[]);groups.get(area).push(slot)}}
 return groups;
}
// Inventory tabs are derived from existing catalog slots; no fictitious equipment records.
function rfWheelGroups(data,own){
 const pages=new Map(),labels=new Map(),special=[],seen=new Set(),layout=data.inventoryLayout;
 if(layout?.configured){
  const valid=(layout.tabs||[]).filter(t=>t.status==='active').sort((a,b)=>a.order-b.order||String(a.id).localeCompare(String(b.id)));
  for(const t of valid){pages.set(t.id,[]);labels.set(t.id,t.name)}
  const slots=new Map(),categories=new Map(),categoryData=new Map((layout.available?.categories||data.categories||[]).map(c=>[c.id,c]));
  for(const a of layout.assignments||[])if(a.kind==='slot')slots.set(a.key,a.tabId);else if(a.kind==='category')categories.set(a.key,a.tabId);
  function categoryTab(id){
   const visited=new Set();while(id&&!visited.has(id)){visited.add(id);const c=categoryData.get(id);if(!c||c.effectiveStatus==='archived'||c.status==='archived')return null;if(categories.has(id))return categories.get(id);id=c.parentId}
   return null;
  }
  const available=data.items||[],UNASSIGNED='__rf_ui_unassigned';function append(tab,slot){const id=pages.has(tab)?tab:UNASSIGNED;if(!pages.has(id)){pages.set(id,[]);labels.set(id,'Другие')}pages.get(id).push(slot)}
  for(const slot of data.equipment.slots){if(seen.has(slot.key))continue;seen.add(slot.key);let tab;
   if(slot.status==='archived'){append(null,slot);continue}if(slots.has(slot.key))tab=slots.get(slot.key);
   else{
    const pick=own?.slots?.find(x=>x.key===slot.key),actual=pick?.item?(available.find(x=>x.id===pick.item.id)||pick.item):null;
    if(actual?.categoryId)tab=categoryTab(actual.categoryId);
    else{const matching=available.filter(x=>x.status==='active'&&gearNorm(x.slot)===gearNorm(slot.key)),assignments=new Set(matching.map(x=>categoryTab(x.categoryId)));if(assignments.size===1)tab=[...assignments][0]}
   }
   append(tab,slot)
  }
  return {pages,labels,special}
 }
 // Previous guilds without layout configuration retain the preexisting category grouping.
 for(const [group,slots] of gearGroupOrder(data))for(const slot of slots){
  if(seen.has(slot.key))continue;seen.add(slot.key);
  if(slot.status==='archived'){if(!pages.has('Другие')){pages.set('Другие',[]);labels.set('Другие','Другие')}pages.get('Другие').push(slot);continue}if(group==='Биокостюмы'||group==='Роверы'){special.push(slot);continue}
  let label=group==='Оружие'||group==='Броня'?'Оружие / броня':group==='Бижутерия и аксессуары'?'Аксессуары':group;
  if(!pages.has(label)){pages.set(label,[]);labels.set(label,label)}pages.get(label).push(slot);
 }
 return {pages,labels,special};
}
function gearGridRender(list,data,own,editable=false){
 const identity=editable?gearAutoIdentity():null;if(editable){if(!gearAutoSame(identity,gearGridScope)){gearGridClear();gearGridScope=identity}gearGridTiles.clear()}
 const wrap=el('div',undefined,'rf-gear-grid'+(editable?' rf-wheel-mode':'')),board=el('div',undefined,'rf-gear-body'),heroes=el('div',undefined,'rf-gear-heroes'),bottom=el('div',undefined,'rf-gear-extras'),editor=el('div',undefined,'rf-gear-editors');
 list.append(wrap);if(!editable)wrap.append(heroes,board,bottom);else wrap.append(board,bottom,editor);
 const groups=gearGridGroups(data),panels=new Map(),tiles=new Map();
 const getItem=id=>data.items.find(x=>x.id===id);
 function pickFor(slot){return own?.slots.find(x=>x.key===slot.key)}
 function paint(tile,slot,value,upgrade,pick,queued){
  const item=getItem(value)||(pick?.item?.id===value?pick.item:null),icon=item?rfEntityIcon(item,'item','rf-gear-item-icon'):null;
  tile.replaceChildren();tile.append(el('span',rfHeadSlotLabel_(slot.label||slot.key),'rf-gear-slot-name'));
  const square=el('span',undefined,'rf-gear-icon-square');if(icon)square.append(icon);else square.append(el('span',item?'Нет иконки':value==='empty'?'Пусто':'—','rf-gear-placeholder'));
  const info=el('span',undefined,'rf-gear-text');info.append(item?rfItemLabelNode('strong',[item.tier||'Без тира',rfItemColor(item)||'Цвет не указан'].join(' · '),item,'rf-gear-item-name'):el('strong',value==='empty'?'Пустой слот':value==='unknown'?'Не указано':'Предмет недоступен','rf-gear-item-name'));tile.append(square,info);
  const extra=[item&&upgrade!==''&&upgrade!=null?'+'+upgrade:'',item?rfItemVariant(item,data.items):''].filter(Boolean).join(' · ');
  if(editable){info.replaceChildren(item?rfItemLabelNode('strong',item.name||rfItemShort(item,upgrade,data.items),item,'rf-gear-item-name'):el('strong',value==='empty'?'Пустая ячейка':value==='unknown'?'Не указано':'Предмет недоступен','rf-gear-item-name'));if(item&&item.tier)square.append(rfItemLabelNode('span',String(item.tier),item,'rf-wheel-tier'));if(item&&upgrade!==''&&upgrade!=null)square.append(el('span','+'+upgrade,'rf-wheel-upgrade'))}
  if(extra&&!editable)info.append(el('span',extra,'rf-gear-meta'));
  // Full accessible text remains available when the equal-height visual card clamps a long label.
  const accessibleSlot=[rfHeadSlotLabel_(slot.label||slot.key),item?rfItemShort(item,upgrade,data.items):value==='empty'?'Пустой слот':value==='unknown'?'Не указано':'Предмет недоступен',queued==='error'?'Не сохранено':queued==='invalid'?'Ошибка заточки':queued==='saving'?'Сохраняем…':queued?'Ожидает сохранения':''].filter(Boolean).join(' · ');
  const fullLabel=editable&&item?.name?[accessibleSlot,item.name].filter(Boolean).join(' · '):accessibleSlot;tile.setAttribute('title',fullLabel);if(editable)tile.setAttribute('aria-label',fullLabel);

  const hex=rfItemFrameHex(item);if(hex){rfItemFrame(square,hex,true);square.style.borderColor=hex;if(editable)square.style.setProperty('--rf-wheel-rarity',hex)}
  tile.classList.toggle('is-empty',value==='empty');tile.classList.toggle('is-unknown',value==='unknown');
  if(queued)tile.append((window.RFLocale?.trackText||((x)=>x))(el('span',queued==='error'?'Не сохранено':queued==='invalid'?'Ошибка заточки':queued==='saving'?'Сохраняем…':'Ожидает сохранения','rf-gear-queue '+(['error','invalid'].includes(queued)?'is-error':''))));
 }

 function show(key){
  gearGridOpenKey=key;for(const [k,p] of panels){p.hidden=k!==key;const t=tiles.get(k);t.setAttribute('aria-expanded',String(k===key))}
 }
 function tileFor(slot,hero=false,small=false){
  const pick=pickFor(slot),tile=el(editable?'button':'article',undefined,'rf-gear-tile'+(hero?' rf-gear-hero':'')+(small?' rf-gear-small':''));
  if(!editable){paint(tile,slot,pick?.item?.id||pick?.status||'unknown',pick?.upgrade,pick,null);const owners=window.RFItemOwnersButton?.(pick?.item);if(owners)tile.append(owners);return tile}
  tile.type='button';tile.setAttribute('aria-expanded','false');
  const panel=el('section',undefined,'rf-gear-editor guild-card');panel.hidden=true;
  const title=el('h4',rfHeadSlotLabel_(slot.label||slot.key)),dismiss=(window.RFLocale?.trackText||((x)=>x))(el('button','Готово','compact'));dismiss.type='button';
  const select=el('select'),upgrade=el('input');select.setAttribute('aria-label',rfHeadSlotLabel_(slot.label));upgrade.setAttribute('aria-label','Заточка '+rfHeadSlotLabel_(slot.label));upgrade.type='number';upgrade.min='0';upgrade.max='999';upgrade.step='1';(window.RFLocale?window.RFLocale.setAttr(upgrade,"placeholder",'Заточка'):upgrade.placeholder='Заточка');
  select.append((window.RFLocale?.trackText||((x)=>x))(eqOption('unknown','Не указано')),(window.RFLocale?.trackText||((x)=>x))(eqOption('empty','Пустой слот')));
  const items=data.items.filter(x=>x.status==='active'&&String(x.slot||'').normalize('NFKC').trim().toLowerCase()===slot.key);
  for(const x of items)select.append(eqOption(x.id,rfItemShort(x,null,data.items)));
  if(pick?.item&&!items.some(x=>x.id===pick.item.id)){const x=eqOption(pick.item.id,rfItemShort(pick.item,null,data.items)+' · архив');x.disabled=true;select.append(x)}
  select.value=pick?.item?.id||pick?.status||'unknown';upgrade.value=pick?.upgrade??'';upgrade.disabled=['unknown','empty'].includes(select.value);
  const sourceColor=el('p',undefined,'hint gear-source-color'),saveUI=gearAutoAttach(slot.key,select,upgrade,sourceColor,data);
  const refresh=()=>{const draft=gearAutoDrafts.get(slot.key),moderated=!!data.equipmentReview;if(moderated){const pending=window.RFEquipmentReviewFind?.(data,slot.key);paint(tile,slot,pick?.item?.id||pick?.status||'unknown',pick?.upgrade,pick,draft?.state||null);if(!draft&&pending?.status==='pending'){const label=pending.stale?'Заявка требует обновления':'Ожидает подтверждения';tile.append((window.RFLocale?.trackText||((x)=>x))(el('span',label,'rf-gear-queue')));tile.setAttribute('aria-label',(tile.getAttribute('aria-label')||'')+' · '+(window.RFLocale?.translate?.(label)||label))}}else paint(tile,slot,select.value,upgrade.value,pick,draft?.state)};
  const change=select.onchange,input=upgrade.oninput;select.onchange=()=>{change();refresh()};upgrade.oninput=()=>{input();refresh()};
  const sl=(window.RFLocale?.trackText||((x)=>x))(el('label','Предмет')),ul=(window.RFLocale?.trackText||((x)=>x))(el('label','Заточка (необязательно)'));sl.append(select);ul.append(upgrade);rfBindEntityPreview(select,id=>getItem(id)||(pick?.item?.id===id?pick.item:null));
  panel.append(title,sl,sourceColor,ul,...saveUI,dismiss);editor.append(panel);panels.set(slot.key,panel);tiles.set(slot.key,tile);gearGridTiles.set(slot.key,refresh);
  dismiss.onclick=()=>{gearAutoBlur(slot.key);show(null);if(tile.focus)tile.focus()};
  tile.onclick=()=>{const was=gearGridOpenKey;show(was===slot.key?null:slot.key);if(was!==slot.key&&select.focus)select.focus()};
  refresh();return tile
 }
 function area(parent,name,slots,label,{hero=false,small=false}={}){
  if(!slots.length)return;
  const zone=el('div',undefined,'rf-gear-zone rf-gear-zone-'+name);for(const slot of slots)zone.append(tileFor(slot,hero,small));parent.append(zone)
 }
 if(editable){
  const sections=rfWheelGroups(data,own),tabs=el('div',undefined,'rf-wheel-tabs'),nav=el('div',undefined,'rf-wheel-pages'),prev=el('button','‹','compact'),next=el('button','›','compact'),counter=el('span'),ring=el('div',undefined,'rf-wheel-ring'),center=el('div',undefined,'rf-wheel-center'),badge=el('span','◇','rf-wheel-center-badge'),caption=el('strong'),all=new Map();
  prev.type=next.type='button';(window.RFLocale?window.RFLocale.setAttr(prev,'aria-label','Предыдущая страница слотов'):prev.setAttribute('aria-label','Предыдущая страница слотов'));(window.RFLocale?window.RFLocale.setAttr(next,'aria-label','Следующая страница слотов'):next.setAttribute('aria-label','Следующая страница слотов'));tabs.setAttribute('role','tablist');(window.RFLocale?window.RFLocale.setAttr(tabs,'aria-label','Категории экипировки'):tabs.setAttribute('aria-label','Категории экипировки'));center.append(badge,caption);ring.append(center);board.className='rf-wheel-board';board.append(ring);bottom.className='rf-wheel-bottom';bottom.append(nav,tabs);nav.append(prev,counter,next);
  const keys=[...sections.pages.keys()];if(!keys.includes(gearGridActiveTab)){gearGridActiveTab=keys[0]||null;gearGridPage=0}
  for(const slots of sections.pages.values())for(const slot of slots)all.set(slot.key,tileFor(slot));const side=$('rfEquipmentSpecials'),sideTiles=el('div',undefined,'rf-wheel-specials');
  if(side){side.replaceChildren();side.hidden=!sections.special.length;if(sections.special.length)side.append((window.RFLocale?.trackText||((x)=>x))(el('h4','Дополнительная экипировка')),sideTiles)}
  else if(sections.special.length){wrap.append(heroes);heroes.append(sideTiles)}
  for(const slot of sections.special)sideTiles.append(tileFor(slot,true));
  const places=[[1,2],[1,1],[1,3],[3,1],[3,3],[3,2],[2,1],[2,3]],pageSize=places.length;
  function renderTab(){
   const slots=sections.pages.get(gearGridActiveTab)||[],num=Math.max(1,Math.ceil(slots.length/pageSize));gearGridPage=Math.max(0,Math.min(num-1,gearGridPage));
   const page=slots.slice(gearGridPage*pageSize,(gearGridPage+1)*pageSize);ring.replaceChildren(center);
   caption.textContent=sections.labels.get(gearGridActiveTab)||'Экипировка';if(gearGridActiveTab==='__rf_ui_unassigned'||!data.inventoryLayout?.configured)window.RFLocale?.trackText(caption);badge.textContent='◇';ring.hidden=!keys.length;tabs.hidden=!keys.length;if(!slots.length&&keys.length)caption.append((window.RFLocale?.trackText||((x)=>x))(el('span','Нет назначенных слотов','hint')));nav.hidden=num<=1;counter.textContent=(gearGridPage+1)+' / '+num;prev.disabled=gearGridPage===0;next.disabled=gearGridPage>=num-1;
   page.forEach((slot,i)=>{const t=all.get(slot.key);t.style.setProperty('--rf-wheel-row',String(places[i][0]));t.style.setProperty('--rf-wheel-col',String(places[i][1]));ring.append(t)});
   for(const b of tabs.children)b.setAttribute('aria-selected',String(b.dataset.wheelTab===gearGridActiveTab));
   if(gearGridOpenKey&&!page.some(x=>x.key===gearGridOpenKey)&&!sections.special.some(x=>x.key===gearGridOpenKey)){gearAutoBlur(gearGridOpenKey);show(null)}
  }
  for(const label of keys){const b=el('button',sections.labels.get(label)||label,'rf-wheel-tab');if(label==='__rf_ui_unassigned'||!data.inventoryLayout?.configured)window.RFLocale?.trackText(b);b.type='button';b.dataset.wheelTab=label;b.setAttribute('role','tab');b.onclick=()=>{gearGridActiveTab=label;gearGridPage=0;renderTab()};tabs.append(b)}
  prev.onclick=()=>{gearGridPage--;renderTab()};next.onclick=()=>{gearGridPage++;renderTab()};renderTab();show(panels.has(gearGridOpenKey)?gearGridOpenKey:null);
 }else{
 area(heroes,'biosuit',groups.get('biosuit')||[],'Биокостюм',{hero:true});area(heroes,'rover',groups.get('rover')||[],'Ровер',{hero:true});
 for(const name of ['head','neck','torso','arms','legs','boots'])area(board,name,groups.get(name)||[],name);
 const weapons=groups.get('weapon')||[];area(board,'weapon-left',weapons.slice(0,1),'Оружие');area(board,'weapon-right',weapons.slice(1,2),'Доп. оружие');
 heroes.hidden=!heroes.children.length;board.hidden=!board.children.length;
 const extras=[['accessory','Бижутерия и аксессуары',groups.get('accessory')||[]],['module','Модули',groups.get('module')||[]],['other','Другие слоты',[...weapons.slice(2),...(groups.get('other')||[])]]];
 for(const [name,label,slots] of extras){if(!slots.length)continue;const section=el('section',undefined,'rf-gear-extra');section.append(el('h4',label));area(section,name,slots,label,{small:name!=='other'});bottom.append(section)}
 bottom.hidden=!bottom.children.length;if(editable)show(panels.has(gearGridOpenKey)?gearGridOpenKey:null);
 }

 if(!data.equipment.slots.length)wrap.append((window.RFLocale?.trackText||((x)=>x))(el('p','Глава ещё не добавил предметы со слотами.','hint')));
}
// Refresh compact status immediately when the original autosave queue updates.
const gearGridPrevPaint=gearAutoPaint;
gearAutoPaint=function(key,...args){const result=gearGridPrevPaint(key,...args);gearGridTiles.get(key)?.();return result};

function eqRender(data){
 if(!data.equipment)return;eqCurrent=data;renderGuildGear(data);$('ownEquipmentPanel').hidden=false;$('auctionEquipmentPanel').hidden=false;
 const list=$('ownEquipmentRows');list.replaceChildren();gearAutoSync();gearAutoUI.clear();
 const own=data.equipment.rows.find(r=>r.userId===current?.userId);
 gearGridRender(list,data,own,true);
 const rules=data.equipment.controls;$('auctionControlsForm').hidden=data.role!=='leader';$('auctionExcludeSame').checked=rules.excludeSame;$('auctionPriorityEnabled').checked=rules.priorityEnabled;$('auctionMultiplierEnabled').checked=rules.multiplierEnabled;
 if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('auctionControlsSummary'),'auctionGearRules',[rules.excludeSame,rules.priorityEnabled,rules.multiplierEnabled]);else $('auctionControlsSummary').textContent='Исключение совпадающего слота/тира: '+(rules.excludeSame?'да':'нет')+' · приоритет: '+(rules.priorityEnabled?'да':'нет')+' · коэффициент: '+(rules.multiplierEnabled?'включён':'выключен');
 const target=$('equipmentTarget');target.replaceChildren();for(const report of data.equipment.reports){const x=rfCatalogIndex(data.items)?.exact.get(report.itemId);if(x)target.append(eqOption(report.itemId,rfItemShort(x,null,data.items)))}
 if(data.equipment.reports.some(x=>x.itemId===eqTarget))target.value=eqTarget;eqRenderReport();
}
// Read-only guild comparison is available to every active member, not only managers.
function renderGuildGear(data){
 const panel=$('guildGearOverview'),catalog=$('guildGearCatalog'),target=$('guildGearTarget'),memberList=$('guildGearMembers'),prev=target.value;
 panel.hidden=false;catalog.replaceChildren();target.replaceChildren();memberList.replaceChildren();
 const active=data.items.filter(x=>x.status==='active');if(!window.RFCatalogTreeOwnsLists)catalog.append(rfPublicCatalogTable('Каталог предметов гильдии',active.map(x=>rfPublicCatalogRow(x))))
 for(const report of data.equipment.reports){const x=rfCatalogIndex(active)?.exact.get(report.itemId);if(x)target.append(eqOption(x.id,rfItemShort(x,null,data.items)))}
 if(data.equipment.reports.some(x=>x.itemId===prev))target.value=prev;
 for(const r of data.equipment.rows){const box=el('details',undefined,'gear-member-table-details'),content=el('div');box.append(el('summary',r.nickname),memberLink(r.nickname,r.userId),content);box.ontoggle=()=>{if(box.open&&!content.children.length)content.append(rfGuildGearTable(data,r))};memberList.append(box)}
 renderGuildGearReport();
}
function renderGuildGearReport(){rfBindEntityPreview($('guildGearTarget'),id=>eqCurrent?.items.find(x=>x.id===id));const list=$('guildGearReport'),summary=$('guildGearSummary');list.replaceChildren();const report=eqCurrent?.equipment?.reports.find(x=>x.itemId===$('guildGearTarget').value);if(!report){(window.RFLocale?window.RFLocale.setText(summary,'Для сравнения нужен предмет с указанным слотом и тиром.'):summary.textContent='Для сравнения нужен предмет с указанным слотом и тиром.');return}const rows=report.rows;const counts=[rows.filter(r=>r.status==='same').length,rows.filter(r=>['different','missing'].includes(r.status)).length,rows.filter(r=>r.status==='unknown').length];if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(summary,'gearCompareCounts',counts);else summary.textContent='Есть нужный тир: '+counts[0]+' · Нет нужного тира: '+counts[1]+' · Не указано: '+counts[2];
 const t=rfPublicItemTable('Сравнение по предмету',['Игрок','Надето','Статус','Сравнение']);for(const r of rows){const row=el('tr');rfAdminCell(row,memberLink(r.nickname,r.userId));rfAdminCell(row,r.item?rfEntityTitle(rfItemShort(r.item,r.upgrade),r.item):'—');const status=r.status==='same'?'Нужный тир':r.status==='different'?'Другой тир':r.status==='missing'?'Пустой слот':'Не указано',badge=el('span',status,'gear-status '+(r.status==='same'?'is-present':r.status==='unknown'?'is-unknown':'is-missing'));if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat(badge,'gearCompareStatus',[r.status]);rfAdminCell(row,badge);rfAdminCell(row,r.item?rfGearRelationNode(r):'—');t.body.append(row)}if(!rows.length)rfAdminEmpty(t,'Нет участников.');list.append(t.wrap)}
$('guildGearRefresh').onclick=()=>loadCatalog();$('guildGearTarget').onchange=renderGuildGearReport;
for(const prefix of ['raidIcon','itemIcon','skillIcon','guildIcon'])bindIconEditor(prefix);$('guildIconForm').onsubmit=e=>{e.preventDefault();const ic=iconPayload('guildIcon');if(!ic||!Object.hasOwn(ic,'icon'))return;guildAction('guildIconSave',ic,'Герб гильдии сохранён.')};
$('equipmentRefresh').onclick=()=>loadCatalog();$('equipmentTarget').onchange=eqRenderReport;
$('auctionControlsForm').onsubmit=e=>{e.preventDefault();catalogMutate('guildAuctionControlsSave',{excludeSame:$('auctionExcludeSame').checked,priorityEnabled:$('auctionPriorityEnabled').checked,multiplierEnabled:$('auctionMultiplierEnabled').checked},'Правила сохранены.')};
$('equipmentPrioritySave').onclick=()=>catalogMutate('guildAuctionPrioritySave',{itemId:$('equipmentTarget').value,users:[...$('equipmentReportRows').querySelectorAll('input[data-priority-user]:checked')].map(x=>x.dataset.priorityUser)},'Приоритет сохранён.');


// Access controls: public read-only health, server authoritative. No feature depends on a local role claim.
function siteAccessApplyPublic(x){
 const closed=x.siteClosed===true,enabled=typeof x.registrationEnabled==='boolean'?x.registrationEnabled:true,guest=x.guestEnabled!==false;
 siteAccessPublic={siteClosed:closed,registrationEnabled:enabled&&!closed,guestEnabled:guest&&!closed};
 $('guestBtn').disabled=closed||!guest;$('guestAccessNotice').hidden=closed||guest;$('registerTab').disabled=closed||!enabled;
 if(closed&&current&&current.role!=='admin'){if(hasEffectiveCharacterContext()){requestCharacterContextReload(true);return}clearLocal();showAuth();message(errors.SITE_CLOSED,true)}
 else if(!guest&&current?.role==='guest'){clearLocal();showAuth();message(errors.GUEST_DISABLED,true)}
 else if((closed||!enabled)&&!$('registerForm').hidden){setMode('login');message(closed?errors.SITE_CLOSED:errors.REGISTRATION_CLOSED,true)}
}
function siteAccessRefresh(){
 if(siteAccessHealthFlight)return siteAccessHealthFlight;
 if(!endpoint())return Promise.resolve(siteAccessPublic);
 const p=api('health').then(x=>{siteAccessApplyPublic(x);return x});
 siteAccessHealthFlight=p;const clear=()=>{if(siteAccessHealthFlight===p)siteAccessHealthFlight=null};p.then(clear,clear);return p
}
function siteAccessRenderAdmin(access){
 if(current?.role!=='admin'||!access||typeof access.adminOnly!=='boolean'||typeof access.registrationEnabled!=='boolean'||typeof access.revision!=='string')return;
 siteAccessAdmin={...access,guestEnabled:access.guestEnabled!==false};$('adminSiteMode').value=access.adminOnly?'admin':'open';$('adminRegistrationEnabled').checked=access.registrationEnabled;$('adminGuestEnabled').checked=siteAccessAdmin.guestEnabled;
 $('adminSiteMode').disabled=siteAccessBusy;$('adminRegistrationEnabled').disabled=siteAccessBusy;$('adminGuestEnabled').disabled=siteAccessBusy;$('adminSiteAccessSave').disabled=siteAccessBusy;
 (window.RFLocale?window.RFLocale.setText($('adminSiteAccessStatus'),access.adminOnly?'Действующий режим: только администратор.':siteAccessAdmin.guestEnabled?'Действующий режим: сайт открыт.':'Действующий режим: только зарегистрированные пользователи.'):$('adminSiteAccessStatus').textContent=access.adminOnly?'Действующий режим: только администратор.':siteAccessAdmin.guestEnabled?'Действующий режим: сайт открыт.':'Действующий режим: только зарегистрированные пользователи.');
}
$('adminSiteAccessForm').onsubmit=async e=>{
 e.preventDefault();if(current?.role!=='admin'||!siteAccessAdmin||siteAccessBusy)return;
 const who=current,prev=siteAccessAdmin,adminOnly=$('adminSiteMode').value==='admin',registrationEnabled=$('adminRegistrationEnabled').checked,guestEnabled=$('adminGuestEnabled').checked;
 if(adminOnly===prev.adminOnly&&registrationEnabled===prev.registrationEnabled&&guestEnabled===prev.guestEnabled)return;
 if(!(await window.RFDialog.ask(adminOnly?window.RFDialog.t('Закрыть сайт для всех игроков и гостей, включая уже вошедших? Администраторы сохранят доступ.'):window.RFDialog.t('Применить выбранные настройки доступа, регистрации и гостевого входа?'))))return;
 siteAccessBusy=true;$('adminSiteAccessSave').disabled=true;$('adminSiteMode').disabled=true;$('adminRegistrationEnabled').disabled=true;$('adminGuestEnabled').disabled=true;
 try{const x=await api('adminSiteAccessSet',{token:token(),adminOnly,registrationEnabled,guestEnabled,expectedRevision:prev.revision,confirm:true});if(who!==current)return;siteAccessBusy=false;if(adminData)adminData.access=x.access;siteAccessRenderAdmin(x.access);siteAccessApplyPublic({siteClosed:x.access.adminOnly,registrationEnabled:x.access.registrationEnabled,guestEnabled:x.access.guestEnabled});}
 catch(e){if(who===current){siteAccessBusy=false;siteAccessRenderAdmin(prev);$('adminSiteAccessStatus').textContent=failure(e);}}
 finally{if(who===current){siteAccessBusy=false;$('adminSiteAccessSave').disabled=false;$('adminSiteMode').disabled=false;$('adminRegistrationEnabled').disabled=false;$('adminGuestEnabled').disabled=false}}
};
if(!config.demo){setInterval(()=>{if(!document.hidden&&endpoint())siteAccessRefresh().catch(()=>{})},90000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&endpoint())siteAccessRefresh().catch(()=>{})})}

init();

