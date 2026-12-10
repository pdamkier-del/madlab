import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encryptBackup,decryptBackup} from '../src/backup.js';
test('private backup roundtrips without plaintext and rejects wrong password, tampering and unsupported parameters',async()=>{
 const original={state:{notes:'synthetic private note',lots:[{quantity:123}]},members:['synthetic-id']},password='synthetic test password '+crypto.randomUUID();
 const encrypted=await encryptBackup(original,password);assert.ok(!JSON.stringify(encrypted).includes('synthetic private note'));
 assert.deepEqual(await decryptBackup(encrypted,password),original);
 await assert.rejects(decryptBackup(encrypted,'different synthetic password'),/kunne ikke åbnes/);
 const tampered={...encrypted,ciphertext:(encrypted.ciphertext[0]==='A'?'B':'A')+encrypted.ciphertext.slice(1)};
 await assert.rejects(decryptBackup(tampered,password),/kunne ikke åbnes/);
 await assert.rejects(decryptBackup({...encrypted,iterations:1},password),/understøttes ikke/);
 await assert.rejects(encryptBackup(original,'short'),/mindst 16/);
});
