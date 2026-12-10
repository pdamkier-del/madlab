import {encryptBackup} from './backup.js';
import {createAuthClient,validateBackendConfig} from './auth.js';
const key='madlab.test-backend-config';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let hooks={},active=false;
export function setAccountCallbacks(value){hooks=value;}
let config=null,client=null,households=[],members=[],selected='',notice='',invitation=null,busy=false;
try {const saved=localStorage.getItem(key);if(saved){config=validateBackendConfig(JSON.parse(saved));client=createAuthClient(config);}}catch{/* Ignore invalid config without accepting privileged keys. */}
export function renderAccountPanel(){
 const panel=document.querySelector('#account-panel');if(!panel)return;
 const owner=households.find(h=>h.id===selected)?.role==='owner';
 panel.innerHTML=`<h2>Fælles husstand · syntetisk test</h2><p>Log ind med en syntetisk testkonto. Vælg derefter udtrykkeligt fælles testdata. Dine eksisterende lokale data bliver bevaret og uploades ikke.</p>
 <p role="status">${esc(notice)}</p>
 <details><summary>Testforbindelse</summary><form id="auth-config" class="stack"><label>Projektadresse<input name="url" type="url" required value="${esc(config?.url??'')}"></label><label>Offentlig publishable/anon-nøgle<input name="key" type="password" required autocomplete="off" value="${esc(config?.key??'')}"></label><button>Gem testforbindelse</button></form></details>
 ${client?.user?`<p>Logget ind som ${esc(client.user.email)}. Sessionen huskes kun indtil siden genindlæses.</p><button type="button" data-auth-action="signout">Log ud</button>
 <form id="auth-create" class="row"><label>Ny testhusstand<input name="name" maxlength="80" required></label><button>Opret testhusstand</button></form>
 <form id="auth-join" class="row"><label>Invitationskode<input name="token" type="password" required autocomplete="off"></label><button>Deltag med invitation</button></form>
 <label>Din testhusstand<select id="auth-household"><option value="">Vælg husstand</option>${households.map(h=>'<option value="'+esc(h.id)+'"'+(selected===h.id?' selected':'')+'>'+esc(h.name)+(h.role==='owner'?' · Ejer':' · Medlem')+'</option>').join('')}</select></label>
 ${selected?(active?'<p>Fælles testdata er valgt.</p><button type="button" data-auth-action="leave">Tilbage til lokale data</button>':'<label><input id="auth-synthetic-confirm" type="checkbox"> Jeg bruger kun syntetiske testdata</label><button type="button" data-auth-action="activate">Åbn fælles testdata</button>'):''}
 ${selected?'<ul>'+members.map(m=>'<li>'+(m.user_id===client.user.id?'Dig':'Medlem '+esc(m.user_id.slice(0,8)))+' · '+esc(m.role)+(owner&&m.role!=='owner'?' <button type="button" data-auth-action="revoke" data-user="'+esc(m.user_id)+'">Fjern medlem</button>':'')+'</li>').join('')+'</ul>':''}
 ${owner?'<form id="auth-invite" class="row"><label>Modtagerens verificerede test-email<input name="email" type="email" required></label><button>Opret invitation</button></form>':''}
 ${owner?'<details><summary>Krypteret testbackup</summary><p>Kun ejeren kan hente den fulde backup. Gem filen og adgangssætningen hver for sig. Gendannelse af fælles data kræver den kontrollerede restoreprocedure.</p><form id="auth-backup" class="stack"><label>Ny adgangssætning (mindst 16 tegn)<input name="passphrase" type="password" minlength="16" required autocomplete="new-password"></label><button>Hent krypteret testbackup</button></form></details><details><summary>Slet testhusstand</summary><p>Sletter denne husstands serverdata, receipts, invitationer og medlemskaber. Lokale data bevares. Tag først en krypteret backup.</p><form id="auth-delete" class="stack"><label>Skriv husstandens fulde navn<input name="confirmation" required autocomplete="off"></label><button>Slet denne testhusstand</button></form></details>':''}
 ${invitation?'<section><p>Engangskoden gælder kun den valgte verificerede modtager i 24 timer. Del den privat; den gemmes ikke her efter genindlæsning.</p><label>Invitationskode til deling<input id="auth-invite-token" type="password" readonly value="'+esc(invitation.token)+'"></label> <button type="button" data-auth-action="show-token">Vis kode</button> <button type="button" data-auth-action="revoke-invite">Tilbagekald invitation</button></section>':''}`
 :config?'<p>Forbindelse: '+esc(config.url)+'</p><form id="auth-signin" class="stack"><label>Test-email<input name="email" type="email" required autocomplete="username"></label><label>Adgangskode<input name="password" type="password" required autocomplete="current-password"></label><button>Log ind i testhusstand</button></form>':'<p>Opsæt testforbindelsen ovenfor for at logge ind.</p>'}`;
 for(const c of panel.querySelectorAll('button,input,select'))c.disabled=busy;
 if(active)for(const c of panel.querySelectorAll('#auth-config input,#auth-config button,#auth-create input,#auth-create button,#auth-join input,#auth-join button,#auth-household'))c.disabled=true;
}
async function reloadHouseholds(){households=await client.call({action:'list'});if(!households.some(h=>h.id===selected))selected=households[0]?.id??'';members=selected?await client.call({action:'members',householdId:selected}):[];}
async function task(fn){if(busy)return;busy=true;notice='Arbejder…';renderAccountPanel();try{const message=await fn();notice=message??'Handlingen er gennemført.';}catch(e){notice=e.message;if(e.status===403){invitation=null;try{await reloadHouseholds();}catch{households=[];members=[];selected='';}}}finally{busy=false;renderAccountPanel();}}
document.addEventListener('submit',e=>{
 if(!e.target.closest('#account-panel'))return;e.preventDefault();e.stopImmediatePropagation();
 const form=e.target,data=new FormData(form);const value=n=>String(data.get(n)??'');
 task(async()=>{
  if(form.id==='auth-config'){config=validateBackendConfig({url:value('url').replace(/\/$/,''),key:value('key')});localStorage.setItem(key,JSON.stringify(config));client=createAuthClient(config);households=[];members=[];selected='';invitation=null;}
  if(form.id==='auth-signin'){await client.signIn(value('email'),value('password'));await reloadHouseholds();}
  if(form.id==='auth-create'){const r=await client.call({action:'create',name:value('name')});selected=r.id;await reloadHouseholds();}
  if(form.id==='auth-join'){const r=await client.call({action:'join',token:value('token')});selected=r.id;await reloadHouseholds();}
  if(form.id==='auth-backup'){const data=await client.call({action:'export',householdId:selected});const sealed=await encryptBackup(data,value('passphrase'));const url=URL.createObjectURL(new Blob([JSON.stringify(sealed)],{type:'application/json'}));Object.assign(document.createElement('a'),{href:url,download:'madlab-private-backup.json'}).click();setTimeout(()=>URL.revokeObjectURL(url),1000);return 'Krypteret backup hentet. Opbevar adgangssætningen separat.';}
  if(form.id==='auth-delete'){const h=households.find(h=>h.id===selected);if(value('confirmation')!==h?.name)throw Error('Navnet stemmer ikke med den valgte testhusstand.');if(!confirm('Slet denne testhusstand og alle dens fælles serverdata?'))return 'Sletning annulleret.';await client.call({action:'delete',householdId:selected,confirmName:value('confirmation')});hooks.leave?.();active=false;invitation=null;await reloadHouseholds();return 'Testhusstanden er slettet. Lokale data er bevaret.';}
  if(form.id==='auth-invite')invitation=await client.call({action:'invite',householdId:selected,email:value('email')});
  return form.id==='auth-config'?'Testforbindelsen er gemt i denne browser.':form.id==='auth-signin'?'Du er logget ind i testbackend.':form.id==='auth-invite'?'Invitationen er oprettet.':'Ændringen er gemt i testbackend.';
 });
},true);
document.addEventListener('change',e=>{if(e.target.id!=='auth-household')return;selected=e.target.value;invitation=null;task(async()=>{members=selected?await client.call({action:'members',householdId:selected}):[];return 'Medlemslisten er hentet.';});});
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-auth-action]');if(!button)return;
 const action=button.dataset.authAction;
 if(action==='activate'&&!document.querySelector('#auth-synthetic-confirm')?.checked){notice='Bekræft først, at du kun bruger syntetiske testdata.';renderAccountPanel();return;}
 if(action==='show-token'){const input=document.querySelector('#auth-invite-token');input.type=input.type==='password'?'text':'password';return;}
 task(async()=>{
  if(action==='activate'){await hooks.activate({client,householdId:selected,scope:config.url+'|'+client.user.id+'|'+selected});active=true;return 'Fælles testdata er åbnet. Lokale data er bevaret.';}
  if(action==='leave'){hooks.leave();active=false;return 'Lokale data er åbnet. Afventende fælles handlinger bevares til næste login.';}
  if(action==='signout'){hooks.leave?.();active=false;try{await client.signOut();}finally{households=[];members=[];selected='';invitation=null;}}
  if(action==='revoke'){await client.call({action:'revoke-member',householdId:selected,userId:button.dataset.user});await reloadHouseholds();}
  if(action==='revoke-invite'){await client.call({action:'revoke-invite',householdId:selected,inviteId:invitation.id});invitation=null;}
  return action==='signout'?'Du er logget ud.':'Ændringen er gemt i testbackend.';
 });
});
