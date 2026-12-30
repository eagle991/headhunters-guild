(function(){
'use strict';
const DAY=86400000,MSK=3*3600000;
const fields=[['attack','Общая атака'],['defense','Общая защита'],['accuracy','Общая меткость'],['evasion','Уклонение'],['combatPower','Боевая мощь'],['level','Уровень']];
const stamp=v=>typeof v==='number'?v:typeof v==='string'&&v?Date.parse(v):NaN;
const dayKey=t=>Number.isFinite(t)?new Date(t).toISOString().slice(0,10):'';
const mskDate=v=>dayKey(stamp(v)+MSK);
const parseDay=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const n=Date.parse(s+'T00:00:00Z');return dayKey(n)===s?n:NaN};
function week(s){const n=parseDay(s);if(!Number.isFinite(n))return null;const monday=n-((new Date(n).getUTCDay()+6)%7)*DAY,thursday=monday+3*DAY,year=new Date(thursday).getUTCFullYear(),jan4=Date.UTC(year,0,4),first=jan4-((new Date(jan4).getUTCDay()+6)%7)*DAY;return {from:dayKey(monday),to:dayKey(monday+6*DAY),year,number:1+Math.round((monday-first)/(7*DAY)),start:monday-MSK,end:monday+7*DAY-MSK-1}}
function shiftWeek(w,offset){return week(dayKey(parseDay(w.from)+offset*7*DAY))}
function summarize(member,w,asOf=Date.now()){
 const eligible=p=>p&&Number.isFinite(stamp(p.at))&&stamp(p.at)<=Math.min(w.end,asOf),points=(member.history||[]).filter(p=>eligible(p)&&stamp(p.at)>=w.start).sort((a,b)=>stamp(a.at)-stamp(b.at));
 const old=eligible(member.baseline)&&stamp(member.baseline.at)<w.start?member.baseline:null,first=old||points[0]||null,last=points.at(-1)||old||null,comparable=!!old||points.length>=2;
 const stats=fields.map(([id,label])=>{const val=p=>p&&p[id]!=null&&p[id]!==''&&Number.isFinite(Number(p[id]))?Number(p[id]):null,a=val(first),b=val(last);return {id,label,start:comparable?a:null,end:b,delta:comparable&&a!==null&&b!==null?b-a:null}});
 const byDay=new Map(),seen=new Set(),missed=[];let present=0,unknown=0,excused=0;
 for(const raid of member.attendance||[]){const t=stamp(raid.at);if(!Number.isFinite(t)||t<w.start||t>Math.min(w.end,asOf)||seen.has(raid.id))continue;seen.add(raid.id);const day=mskDate(t);if(!byDay.has(day))byDay.set(day,{present:0,absent:0,unknown:0,excused:0});const entry=byDay.get(day);if(raid.status==='present'){present++;entry.present++}else if(raid.status==='absent'){missed.push(raid);entry.absent++}else if(raid.status==='excused'){excused++;entry.excused++}else{unknown++;entry.unknown++}}
 const absentDays=[...byDay].filter(([,v])=>v.absent>0&&!v.present&&!v.unknown).map(([d])=>d).sort();
 missed.sort((a,b)=>stamp(a.at)-stamp(b.at));return {stats,baseline:old,first,last,updates:points.length,present,missed,unknown,excused,absentDays,raidDays:byDay.size,uncertainAbsentDays:[...byDay.values()].filter(v=>v.absent>0&&!v.present&&v.unknown>0).length}
}
if(typeof module!=='undefined'&&module.exports){module.exports={week,shiftWeek,mskDate,summarize,parseDay};return}
let weeklyMode='table',chartSnapshot=null,chosen=null,rev=0,loading=false,guild=null,owner=null,cacheOwner=null,cacheGuild=null,loadingWeek=null,inFlight=null,followCurrent=true,profileSignal=null,directorySignal=null;const memo=new Map();
const fmt=v=>v==null?'—':Number(v).toLocaleString('ru-RU'),date=s=>Number.isFinite(parseDay(s))?new Date(parseDay(s)).toLocaleDateString('ru-RU',{timeZone:'UTC'}):'—',dateTime=s=>Number.isFinite(stamp(s))?new Date(stamp(s)).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':'—';
const today=()=>week(mskDate(Date.now()));
const visible=()=>!!myGuild()&&current?.userId&&!$('characterPanel').hidden&&!$('characterOverviewPane').hidden&&!$('dashboard').hidden;
const status=(s,error=false)=>message(s,error,'weeklyMessage');
function clear(){weeklyMode='table';chartSnapshot=null;$('weeklyCharts').replaceChildren();paintMode();rev++;loading=false;loadingWeek=null;inFlight=null;chosen=null;followCurrent=true;profileSignal=directorySignal=null;guild=null;owner=null;$('weeklyHomePanel').hidden=true;$('weeklyContent').hidden=true;$('weeklyStats').replaceChildren();$('weeklyMissedList').replaceChildren();status('')}
function drawPicker(){if(!chosen)chosen=today();const now=today(),through=memo.get(chosen.from)?.through||null,coverage=through&&(chosen.from===now.from||through<chosen.to)?through:null;$('weeklyDate').max=mskDate(Date.now());$('weeklyDate').value=chosen.from;if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('weeklyPeriod'),'weeklyPeriod',[chosen.number,chosen.year,chosen.from,chosen.to,coverage]);else $('weeklyPeriod').textContent='Неделя '+chosen.number+' · '+chosen.year+' · '+date(chosen.from)+' — '+date(chosen.to)+' (МСК)'+(coverage?' · данные по '+date(coverage):'');$('weeklyNext').disabled=chosen.from>=now.from;$('weeklyRefresh').disabled=loading}
function weeklyFields(){return (window.RFCharacterStatBuiltinFields?.(fields)||fields).map(([id,label])=>[id,label,fields.some(([k,l])=>k===id&&l===label)])}
function paintMode(){const charts=weeklyMode==='charts';$('weeklyChartMode').setAttribute('aria-pressed',String(charts));$('weeklyTableMode').setAttribute('aria-pressed',String(!charts));$('weeklyCharts').hidden=!charts;$('weeklyTableWrap').hidden=charts;if(charts&&chartSnapshot){const {member,w,summary}=chartSnapshot;window.RFProgressCharts?.render($('weeklyCharts'),{fields:weeklyFields(),members:[member],from:w.start,to:Math.min(w.end,Date.now()),summary:summary.stats})}}
$('weeklyChartMode').onclick=()=>{weeklyMode='charts';paintMode()};$('weeklyTableMode').onclick=()=>{weeklyMode='table';paintMode()};
window.RFWeeklyVisibleFieldsChanged=()=>{if(chartSnapshot&&chosen?.from===chartSnapshot.w.from&&owner===current&&guild===myGuild()?.guildId){draw(chartSnapshot.member,chartSnapshot.w)}};
function draw(member,w){const summary=summarize(member,w),root=$('weeklyStats');chartSnapshot={member,w,summary};root.replaceChildren();const configured=weeklyFields();for(const s of configured.map(([id,label,localize])=>({...summary.stats.find(v=>v.id===id),label,localize}))){const r=el('tr'),delta=s.delta;r.append(s.localize?(window.RFLocale?.trackText||((x)=>x))(el('th',s.label)):el('th',s.label),el('td',fmt(s.start)),el('td',fmt(s.end)),el('td',delta==null?'—':(delta>0?'+':'')+fmt(delta),delta>0?'up':delta<0?'down':'flat'));root.append(r)}
 let context;if(summary.baseline)context='Начало недели: последнее подтверждение до понедельника, '+dateTime(summary.baseline.at)+'. ';else if(summary.updates>=2)context='До понедельника данных нет. Изменения рассчитаны от первого подтверждения внутри недели, '+dateTime(summary.first.at)+'. ';else context='До понедельника подтверждённых данных нет; прирост за всю неделю не определить. ';
 context+=summary.updates?'Подтверждений за неделю: '+summary.updates+'. Последнее: '+dateTime(summary.last.at)+'.':'Новых подтверждений за неделю нет.';if(summary.baseline&&!summary.updates)context+=' Показатели не менялись в подтверждённой истории.';if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('weeklyStatsContext'),'weeklyStatsContext',[summary.baseline?.at,summary.first?.at,summary.last?.at,summary.updates]);else $('weeklyStatsContext').textContent=context;
 $('weeklyPresent').textContent=String(summary.present);$('weeklyMissed').textContent=String(summary.missed.length);$('weeklyAbsentDays').textContent=String(summary.absentDays.length);$('weeklyUnknown').textContent=String(summary.unknown);$('weeklyExcused').textContent=String(summary.excused);
 const missed=$('weeklyMissedList');missed.replaceChildren();if(!summary.missed.length)missed.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет подтверждённых пропусков.','hint')));for(const raid of summary.missed)missed.append(el('p',dateTime(raid.at)+' · '+raid.name,'hint'));
 if(window.RFLocale?.bindFormat)window.RFLocale.bindFormat($('weeklyAttendanceContext'),'weeklyAttendanceContext',[summary.raidDays,summary.absentDays,summary.uncertainAbsentDays]);else $('weeklyAttendanceContext').textContent=(summary.raidDays?'Дней с записями о рейдах: '+summary.raidDays+'.':'Нет записей о вашем участии в подтверждённых рейдах за эту неделю. Не означает отсутствия в игре.')+(summary.absentDays.length?' Дни пропуска: '+summary.absentDays.map(date).join(', ')+'.':'')+(summary.uncertainAbsentDays?' Не засчитаны дни с пропусками, но также неизвестным статусом участия: '+summary.uncertainAbsentDays+'.':'');
 $('weeklyContent').hidden=false;paintMode()}
// Session memory only. A fetched week is reused until there is relevant evidence of change.
function syncScope(){const who=current,gid=myGuild()?.guildId;if(!who?.userId||!gid)return false;if(owner!==who||guild!==gid){clear();owner=who;guild=gid}if(cacheOwner!==who||cacheGuild!==gid){memo.clear();cacheOwner=who;cacheGuild=gid;profileSignal=directorySignal=null}return true}
async function load(force=false){
 if(!visible()||!syncScope())return;const who=owner,gid=guild,now=today();
 if(!chosen||followCurrent&&chosen.from!==now.from)chosen=now;const w=chosen,key=w.from,entry=memo.get(key);if(entry){memo.delete(key);memo.set(key,entry)}
 if(loading&&loadingWeek===key)return;$('weeklyHomePanel').hidden=false;
 if(entry){draw(entry.member,w);if(!force&&!entry.dirty){if(loading){rev++;loading=false;loadingWeek=null;inFlight=null}drawPicker();status('');return}}
 else $('weeklyContent').hidden=true;
 const r=++rev,through=w.to>mskDate(Date.now())?mskDate(Date.now()):w.to,flight={r,key,who,gid,invalidated:false};inFlight=flight;loading=true;loadingWeek=key;drawPicker();status(entry?'Обновляем недельную сводку…':'Загрузка недельной сводки…');
 try{const x=await api('memberHistory',{token:token(),memberIds:[who.userId],from:w.from,to:through});if(r!==rev||owner!==current||guild!==myGuild()?.guildId)return;const m=x.members?.find(m=>m.userId===who.userId);if(!m){status('Нет подтверждённых данных о персонаже.');return}memo.delete(key);memo.set(key,{member:m,through,dirty:false});while(memo.size>52)memo.delete(memo.keys().next().value);draw(m,w);status('')}
 catch(e){if(r===rev&&owner===current){if(['NO_GUILD','FORBIDDEN','EXPIRED'].includes(e?.code)){memo.clear();clear();return}status('Не удалось получить сводку. Обновите список.',true)}}
 finally{if(inFlight===flight){inFlight=null;loading=false;loadingWeek=null;if(flight.invalidated&&owner===current&&guild===myGuild()?.guildId&&chosen?.from===key&&visible())load(false);else if(r===rev)drawPicker()}}
}
function choose(w){if(!w||w.from>today().from)return;followCurrent=w.from===today().from;chosen=w;load(false)}
$('weeklyPrev').onclick=()=>choose(shiftWeek(chosen||today(),-1));$('weeklyNext').onclick=()=>choose(shiftWeek(chosen||today(),1));$('weeklyToday').onclick=()=>choose(today());$('weeklyDate').onchange=()=>{const w=week($('weeklyDate').value);if(!w||w.from>today().from){drawPicker();return}choose(w)};$('weeklyRefresh').onclick=()=>load(true);
function invalidate(match,{forceInFlight=false}={}){
 if(!syncScope())return;let affected=false;const newlyDirty=new Set();for(const [key,e] of memo){const w=week(key);if(!e.dirty&&match(w,e)){e.dirty=true;newlyDirty.add(key);if(chosen?.from===key)affected=true}}
 // A confirmed new write must supersede a read that started before the write. Repeated
 // observations of the same dirty cached row do not cancel the fresh replacement request.
 if(loadingWeek&&(newlyDirty.has(loadingWeek)||forceInFlight&&match(week(loadingWeek),memo.get(loadingWeek)||null))){if(chosen?.from===loadingWeek)affected=true;if(inFlight){inFlight.invalidated=true;rev++}}
 if(affected&&visible())load(false)
}
const norm=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v),pointSignature=p=>p?JSON.stringify([stamp(p.at||p.updatedAt||p.decidedAt),...fields.map(([id])=>norm(p[id]))]):null;
function profileEvidence(p,{authoritative=false,explicit=false}={}){
 if(!p||!syncScope())return;const at=stamp(p.at||p.updatedAt||p.decidedAt),sig=pointSignature(p);if(!Number.isFinite(at))return;
 // A profileGet provides a global confirmed profile. Treat it as a new signal only after a same-context
 // observation changed; a guild memberDirectory current point is independently authoritative.
 const old=authoritative?directorySignal:profileSignal;if(authoritative)directorySignal=sig;else profileSignal=sig;if(!authoritative&&!explicit&&(!old||old===sig))return;
 invalidate((w,e)=>w.end>=at&&(!e||!e.member.current||stamp(e.member.current.at)<at||stamp(e.member.current.at)===at&&pointSignature(e.member.current)!==sig),{forceInFlight:explicit||!!old&&old!==sig});
}
function rosterStatus(r){if(r.eventPolicy?.attendanceCounted===false||['not_in_roster','optional'].includes(r.myStatus))return undefined;if(r.myStatus==='unknown')return null;if(['present','absent','excused'].includes(r.myStatus))return r.myStatus;return undefined}
function eventMismatch(e,r){const actual=e.member.attendance?.find(a=>String(a.id)===String(r.id)),wanted=rosterStatus(r);return wanted===undefined?!!actual:wanted===null?!actual||actual.status!=null:!actual||actual.status!==wanted}
function raidEvidence(data,mutationId=null){
 if(!data||!syncScope()||!Array.isArray(data.completedRaids))return;const byWeek=new Map();for(const r of data.completedRaids){if(!r?.id||!Number.isFinite(stamp(r.raidAt))||!['present','absent','excused','unknown','not_in_roster','optional'].includes(r.myStatus))continue;const k=week(mskDate(r.raidAt))?.from;if(!k)continue;if(!byWeek.has(k))byWeek.set(k,[]);byWeek.get(k).push(r)}
 // Compact history is partial. Never infer that a missing raid was removed.
 invalidate((w,e)=>{const rows=byWeek.get(w.from)||[];if(!e)return mutationId!==null&&rows.some(r=>String(r.id)===String(mutationId)&&rosterStatus(r)!==undefined);return rows.some(r=>eventMismatch(e,r))},{forceInFlight:mutationId!==null})
}
function invalidateEvent(at){const w=week(mskDate(at));if(w)invalidate(x=>x.from===w.from,{forceInFlight:true})}
window.RFWeeklyObserve=(action,data)=>{
 if(!syncScope())return;if(action==='profileGet'&&data?.profile)profileEvidence(data.profile);
 else if(action==='memberDirectory'){const own=data?.members?.find(x=>x.userId===owner.userId);if(own?.current)profileEvidence(own.current,{authoritative:true})}
 else if(action==='raidList')raidEvidence(data)
};
window.RFWeeklyChanged=(action,payload={},data={})=>{
 if(!syncScope())return;
 if(action==='profileDecide'&&payload.decision==='approve'){
  const own=profileDataOwner===current&&profileData?.latest?.id===payload.reviewId||[...document.querySelectorAll('#reviewList [data-review-id]')].some(e=>e.dataset.reviewId===String(payload.reviewId)&&e.dataset.reviewOwn==='true');
  if(own){const at=Date.now();invalidate(w=>w.end>=at,{forceInFlight:true})}return
 }
 if(action==='profileSubmit'&&data?.latest?.status==='approved'){profileEvidence(data.profile,{explicit:true});return}
 if(action==='raidDecide'&&payload.decision==='approve'){
  const card=data.completedRaids?.find(r=>String(r.id)===String(payload.id));
  if(card){raidEvidence(data,payload.id);return}
  const old=raidData?.submissions?.find(r=>String(r.id)===String(payload.id));if(old&&old.eventPolicy?.attendanceCounted!==false)invalidateEvent(old.submittedAt);return
 }
 if(action==='raidCorrectionApply'&&payload.changedOwn===true)invalidateEvent(payload.eventAt)
};
const prevAuth=showAuth;showAuth=function(...a){memo.clear();cacheOwner=null;cacheGuild=null;return prevAuth(...a)};
const prevClear=clearHome;clearHome=function(...args){memo.clear();cacheOwner=null;cacheGuild=null;clear();return prevClear(...args)};
const prevIdentity=showHomeIdentity;showHomeIdentity=function(...args){const result=prevIdentity(...args);if(!myGuild()){memo.clear();cacheOwner=null;cacheGuild=null;clear()}else if(visible())load();else if(guild!==myGuild().guildId)clear();return result};
const prevCharacter=selectCharacterSection;selectCharacterSection=function(...args){const result=prevCharacter(...args);if(visible())load();return result};
const prevSwitch=switchDashboardTab;switchDashboardTab=function(...args){const result=prevSwitch(...args);if(visible())load();return result};
if(visible())load();
})();
