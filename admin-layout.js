/* Local, temporary site-administrator preview. Never sends a request or writes a server setting. */
(function(){
'use strict';
const panel=$('rfAdminLayoutPanel');if(!panel)return;
const root=document.documentElement,buttons=[...panel.querySelectorAll('[data-layout-choice]')],reset=$('rfAdminLayoutReset');
const layouts=new Set(['centered','sidebar','portal']);
let owner=null,authorized=false,selected='centered';
const identity=()=>!config.demo&&current?.role==='admin'&&typeof current.userId==='string'&&current.userId&&typeof token==='function'&&token()?current.userId:null;
const key=id=>'dkp.adminLayoutPreview.v1.'+encodeURIComponent(id);
function stored(id){try{const choice=sessionStorage.getItem(key(id));if(choice&&!layouts.has(choice))sessionStorage.removeItem(key(id));return layouts.has(choice)?choice:'centered'}catch{return 'centered'}}
function store(id,choice){try{if(choice==='centered')sessionStorage.removeItem(key(id));else sessionStorage.setItem(key(id),choice)}catch{}}
function draw(choice){
 selected=layouts.has(choice)?choice:'centered';
 if(selected==='centered')root.removeAttribute('data-rf-portal-layout');else root.setAttribute('data-rf-portal-layout',selected);
 for(const b of buttons){b.setAttribute('aria-pressed',String(b.dataset.layoutChoice===selected));b.disabled=!authorized}
 if(reset)reset.disabled=!authorized||selected==='centered';
 panel.hidden=!authorized;
}
function revoke(erase=true){const id=owner;if(erase&&id)store(id,'centered');owner=null;authorized=false;draw('centered')}
function enable(user){
 const id=identity();
 // Only called after actual login/session handling or successful adminList render.
 if(!id||current!==user){revoke();return}
 if(owner&&owner!==id)revoke();
 owner=id;authorized=true;draw(stored(id));
}
function choose(choice){if(!authorized||!owner||identity()!==owner){revoke();return}if(!layouts.has(choice))return;store(owner,choice);draw(choice)}
for(const b of buttons)b.addEventListener('click',()=>choose(b.dataset.layoutChoice));
if(reset)reset.addEventListener('click',()=>choose('centered'));
const auth=showAuth;showAuth=function(...args){revoke();return auth(...args)};
const clear=clearAdmin;clearAdmin=function(...args){revoke();return clear(...args)};
const dashboard=showDashboard;showDashboard=function(user,...args){const result=dashboard(user,...args);enable(user);return result};
const render=renderAdmin;renderAdmin=function(...args){const result=render(...args);if(adminData?.ok===true)enable(current);return result};
revoke(false);
})();
