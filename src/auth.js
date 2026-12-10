// Test backend configuration is local and public-only; sessions remain in memory.
export function validateBackendConfig(config){
 if(!config||!/^https:\/\/[a-z]{20}\.supabase\.co$/.test(config.url??''))throw Error('Brug projektets HTTPS-adresse på supabase.co.');
 const key=config.key??'';
 let publicKey=key.startsWith('sb_publishable_');
 if(key.split('.').length===3){try {publicKey=JSON.parse(atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role==='anon';}catch{publicKey=false;}}
 if(!publicKey||key.startsWith('sb_secret_'))throw Error('Kun en offentlig publishable/anon-nøgle er tilladt her.');
 return {url:config.url,key};
}
export function createAuthClient(config){
 const c=validateBackendConfig(config);let session=null;
 async function auth(path,body,token){
  const r=await fetch(c.url+'/auth/v1/'+path,{method:'POST',headers:{apikey:c.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const raw=await r.text();const data=raw?JSON.parse(raw):null;
  if(!r.ok)throw Object.assign(Error('Login kunne ikke gennemføres. Kontrollér oplysningerne.'),{status:401});return data;
 }
 return {
  get user(){return session?.user??null;},
  async signIn(email,password){session=await auth('token?grant_type=password',{email,password});return session.user;},
  async signOut(){const token=session?.access_token;session=null;if(token)await auth('logout',{},token);},
  async call(body){
   if(!session)throw Error('Log ind først.');
   if(session.expires_at<Date.now()/1000+30)session=await auth('token?grant_type=refresh_token',{refresh_token:session.refresh_token});
   const r=await fetch(c.url+'/functions/v1/household',{method:'POST',headers:{apikey:c.key,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json','x-region':'eu-central-1'},body:JSON.stringify(body)});
   const raw=await r.text();const data=raw?JSON.parse(raw):null;
   if(!r.ok)throw Object.assign(Error(r.status===401?'Log ind igen.':r.status===403?'Du har ikke adgang til denne handling.':r.status===409?'Data er ændret. Hent husstanden igen.':'Handlingen blev afvist.'),{status:r.status});
   return data;
  }
 };
}
