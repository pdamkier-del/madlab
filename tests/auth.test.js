import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateBackendConfig} from '../src/auth.js';
test('browser configuration rejects privileged keys and untrusted endpoints',()=>{
 const url='https://'+'a'.repeat(20)+'.supabase.co';
 assert.throws(()=>validateBackendConfig({url,key:'sb_secret_not_for_browser'}));
 const jwt='e30.'+btoa(JSON.stringify({role:'service_role'}))+'.signature';assert.throws(()=>validateBackendConfig({url,key:jwt}));
 assert.throws(()=>validateBackendConfig({url:'https://example.invalid',key:'sb_publishable_example'}));
 assert.deepEqual(validateBackendConfig({url,key:'sb_publishable_example'}),{url,key:'sb_publishable_example'});
});
