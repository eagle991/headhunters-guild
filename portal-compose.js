/* Portal-only composition of existing DOM. Nodes are moved, never cloned; exact original positions restored. */
(function(){
'use strict';
const root=document.documentElement,dashboard=$('dashboard'),home=$('homePanel'),account=$('rfPortalAccountDock'),navDock=$('rfPortalNavDock'),flow=$('rfPortalHomeFlow');
if(!dashboard||!home||!account||!navDock||!flow)return;
const anchors=new Map();let mounted=false,homeMounted=false,guildTitleAnchor=null,auctionAnchor=null,nicknameNode=null,nicknameWrap=null,avatarNode=null,identityNode=null,characterLower=null,allianceFlow=null,managementFlow=null;
function move(node,dest,group){if(!node||!dest||node===dest||node.parentNode===dest)return;const anchor=document.createComment('rf-portal-original');node.parentNode.insertBefore(anchor,node);anchors.set(node,{anchor,group});dest.append(node)}
function restore(group){for(const [node,entry] of [...anchors])if(!group||entry.group===group){if(entry.anchor.parentNode)entry.anchor.parentNode.replaceChild(node,entry.anchor);anchors.delete(node)}}
function admitted(){return root.getAttribute('data-rf-portal-layout')==='portal'&&!!current&&!dashboard.hidden}
function classify(node){
 const id=node.id||'';
 if(id==='homeNoGuild')return 'rfPortalHomeNotice';
 if(id==='guildScheduleHome'||id==='rfHelpTeams')return 'rfPortalHomeEvents';
 if(['homeReviewNotice','homeAuctionWins','homeActiveAuctions','homeNotifications','rfCommunityAdHomeRail'].includes(id))return 'rfPortalHomeRail';
 if(id==='rfPortalShortcuts')return 'rfPortalHomeFeatures';
 if(id==='rfPortalRewardCarousel')return 'rfPortalHomeRewards';
 if(id==='weeklyHomePanel')return 'rfPortalHomeWeekly';
 if(node.classList?.contains('guild-home-identity'))return 'rfPortalHomePrimary';
 if(node.classList?.contains('guild-title'))return 'rfPortalHomeIntro';
 return 'rfPortalHomeExtras';
}
function mountHome(){flow.hidden=false;for(const node of [...home.children]){if(node===flow)continue;move(node,$(classify(node)),'home')}homeMounted=true}
function compactGuildHeader(){
 const panel=$('guildPanel'), title=panel?.querySelector(':scope > .guild-title'),state=$('guildState');
 if(!panel||!title||guildTitleAnchor)return;
 const titleMark=document.createComment('rf-portal-original-guild-title'),stateMark=document.createComment('rf-portal-original-guild-state');
 panel.insertBefore(titleMark,title);if(state)panel.insertBefore(stateMark,state);
 guildTitleAnchor={panel,title,state,titleMark,stateMark};panel.insertBefore(title,panel.firstChild);
 if(state)panel.insertBefore(state,title.nextSibling);
}
function restoreGuildHeader(){if(!guildTitleAnchor)return;const {title,state,titleMark,stateMark}=guildTitleAnchor;if(titleMark.parentNode)titleMark.parentNode.replaceChild(title,titleMark);if(state&&stateMark.parentNode)stateMark.parentNode.replaceChild(state,stateMark);guildTitleAnchor=null}
function compactAuction(){
 const form=$('aucCreate'),lots=$('aucLots');if(!form||!lots||form.parentNode!==lots.parentNode||auctionAnchor)return;
 const marker=document.createComment('rf-portal-original-auction-form');form.parentNode.insertBefore(marker,form);auctionAnchor={form,marker};lots.parentNode.insertBefore(form,lots.nextSibling)
}
function restoreAuction(){if(!auctionAnchor)return;const {form,marker}=auctionAnchor;if(marker.parentNode)marker.parentNode.replaceChild(form,marker);auctionAnchor=null}
function compactCharacter(){
 const overview=$('characterOverviewPane'),custom=$('customStatsPanel'),history=$('customStatsHistory'),prefs=overview?.querySelector(':scope > .character-info-grid');
 if(!overview||!custom||!history||!prefs||characterLower)return;
 const wrap=document.createElement('div'),left=document.createElement('div'),right=document.createElement('div');wrap.id='rfPortalCharacterLower';left.className='rf-portal-character-custom';right.className='rf-portal-character-preferences';wrap.append(left,right);overview.insertBefore(wrap,custom);characterLower=wrap;move(custom,left,'character');move(history,left,'character');move(prefs,right,'character');
 const identity=$('rfPortalCharacterIdentity'),profession=$('professionOwnPanel');if(identity&&profession)move(profession,identity,'character');
}
function compactAlliance(){
 const panel=$('alliancePanel'),invites=$('allianceInvitations'),content=$('allianceContent');
 if(!panel||!invites||!content||allianceFlow)return;
 const wrap=document.createElement('div'),left=document.createElement('div'),right=document.createElement('div');wrap.id='rfPortalAllianceFlow';left.className='rf-portal-alliance-meta';right.className='rf-portal-alliance-events';wrap.append(left,right);panel.insertBefore(wrap,invites);allianceFlow=wrap;
 for(const id of ['allianceInvitations','allianceDetails','allianceCreateForm','allianceInviteForm'])move($(id),left,'alliance');
 move(content,right,'alliance')
}
function compactDkp(){
 const personal=$('homeDkpPersonal'),ledger=$('dkpLedgerPanel');
 if(typeof activeDashboardTab!=='string'||activeDashboardTab!=='dkp'){restore('dkp');return}
 if(!personal||!ledger||personal.parentNode===ledger)return;
 move(personal,ledger,'dkp');const history=ledger.querySelector(':scope > .moderation-section');if(history)ledger.insertBefore(personal,history)
}
function compactManagement(){
 const pane=$('managePeoplePane'),roster=$('guildRoster'),applications=$('guildApplications'),recruitment=$('recruitmentManager');
 if(!pane||!roster||!applications||!recruitment||managementFlow)return;
 const wrap=document.createElement('div'),right=document.createElement('div');wrap.id='rfPortalManagementPeople';right.className='rf-portal-management-applications';pane.insertBefore(wrap,roster);managementFlow=wrap;move(roster,wrap,'management');wrap.append(right);move(applications,right,'management');move(recruitment,right,'management');
}
function avatar(){if(!avatarNode)return;const signed=!!current?.userId&&current.role!=='guest',value=signed?window.RFHeaderAvatarGet?.():null;avatarNode.hidden=!signed;const img=avatarNode.querySelector('img');if(value&&iconValid(value)&&value.length<=8192){if(img&&img.getAttribute('src')===value)return;const photo=document.createElement('img');photo.alt='';photo.decoding='async';photo.src=value;photo.addEventListener('error',()=>{if(photo.parentNode===avatarNode&&window.RFHeaderAvatarGet?.()===value){avatarNode.replaceChildren(document.createTextNode('♙'))}},{once:true});avatarNode.replaceChildren(photo)}else if(img||avatarNode.textContent!=='♙')avatarNode.textContent='♙'}
window.RFHeaderAvatarRender=avatar;
function nickname(){if(!nicknameNode){identityNode=document.createElement('div');identityNode.id='rfPortalIdentity';nicknameWrap=document.createElement('div');nicknameWrap.id='rfPortalNicknameWrap';avatarNode=document.createElement('span');avatarNode.id='rfPortalAccountAvatar';avatarNode.setAttribute('aria-hidden','true');nicknameNode=document.createElement('span');nicknameNode.id='rfPortalNickname';nicknameNode.setAttribute('translate','no');nicknameWrap.append(avatarNode,nicknameNode);identityNode.append(nicknameWrap);account.insertBefore(identityNode,account.firstChild)}const name=String(current?.nickname||'');rfResidualParts(nicknameNode,[['raw',name]]);nicknameNode.title=name;nicknameNode.hidden=!name;nicknameWrap.hidden=!name;avatar();window.RFHeaderMetrics?.()}
function mount(){
 if(!mounted){
  const header=dashboard.querySelector(':scope > .panelhead'),actions=header?.querySelector('.dashboard-header-actions'),nav=dashboard.querySelector(':scope > .task-tabs');
  move($('welcome'),$('rfPortalAccountName'),'shell');move(actions,account,'shell');move($('roleMessage'),$('rfPortalAccountRole'),'shell');move(nav,navDock,'shell');account.hidden=false;navDock.hidden=false;mounted=true;root.setAttribute('data-rf-portal-composed','true');
 }
 mountHome();if(typeof activeDashboardTab==='string'&&activeDashboardTab==='home'&&!home.hidden)move($('notifyWins'),$('rfPortalHomeRail'),'homeNotice');else restore('homeNotice');compactGuildHeader();compactAuction();compactCharacter();compactAlliance();compactDkp();compactManagement();nickname();root.setAttribute('data-rf-portal-page',typeof activeDashboardTab==='string'?activeDashboardTab:'home')
}
function unmount(){if(!mounted&&!homeMounted)return;restore();restoreGuildHeader();restoreAuction();if(characterLower){characterLower.remove();characterLower=null}if(allianceFlow){allianceFlow.remove();allianceFlow=null}if(managementFlow){managementFlow.remove();managementFlow=null}if(identityNode){identityNode.remove();identityNode=null;nicknameNode=null;nicknameWrap=null;avatarNode=null}root.removeAttribute('data-rf-portal-page');account.hidden=true;navDock.hidden=true;flow.hidden=true;root.removeAttribute('data-rf-portal-composed');mounted=homeMounted=false}
function sync(){if(admitted())mount();else unmount()}
const auth=showAuth;showAuth=function(...a){unmount();return auth(...a)};
const show=showDashboard;showDashboard=function(...a){const result=show(...a);sync();return result};
const guild=renderGuilds;renderGuilds=function(...a){const result=guild(...a);sync();return result};
const tab=switchDashboardTab;switchDashboardTab=function(...a){const result=tab(...a);sync();return result};
if(typeof MutationObserver!=='undefined'){
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-rf-portal-layout']});
 // Any later-rendered direct home child is composed once, while actual functional mutations inside cards are ignored.
 new MutationObserver(()=>{if(admitted()&&[...home.children].some(n=>n!==flow))mountHome()}).observe(home,{childList:true});
}
sync();
})();
