const iterations=600000;
const b64=bytes=>btoa(String.fromCharCode(...bytes));
const bytes=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));
const label='madlab-private-backup-v1';
async function key(password,salt,usage){
 if(typeof password!=='string'||password.length<16)throw Error('Brug en adgangssætning på mindst 16 tegn. Gem den separat; den kan ikke genskabes.');
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,usage);
}
// Chunk encoding avoids spreading a potentially large backup onto the call stack.
function encode(data){let text='';for(let i=0;i<data.length;i+=16384)text+=String.fromCharCode(...data.subarray(i,i+16384));return btoa(text);}
export async function encryptBackup(data,password){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(label)},await key(password,salt,['encrypt']),new TextEncoder().encode(JSON.stringify(data)));
 return{format:'madlab-private-backup',version:1,kdf:'PBKDF2-SHA256',iterations,cipher:'AES-256-GCM',salt:b64(salt),iv:b64(iv),ciphertext:encode(new Uint8Array(ciphertext))};
}
export async function decryptBackup(envelope,password){
 if(!envelope||envelope.format!=='madlab-private-backup'||envelope.version!==1||envelope.kdf!=='PBKDF2-SHA256'||envelope.iterations!==iterations||envelope.cipher!=='AES-256-GCM'
  ||typeof envelope.salt!=='string'||envelope.salt.length!==24||typeof envelope.iv!=='string'||envelope.iv.length!==16||typeof envelope.ciphertext!=='string'||envelope.ciphertext.length>30000000)throw Error('Backupformatet understøttes ikke.');
 try{
  const salt=bytes(envelope.salt),iv=bytes(envelope.iv);if(salt.length!==16||iv.length!==12)throw Error('Invalid header');
  const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(label)},await key(password,salt,['decrypt']),bytes(envelope.ciphertext));
  return JSON.parse(new TextDecoder().decode(clear));
 }catch{throw Error('Backup kunne ikke åbnes: forkert adgangssætning eller ændret fil.');}
}
