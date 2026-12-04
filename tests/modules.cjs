const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {files,source}=require('../tools/backend-source.cjs');
assert.deepEqual(fs.readdirSync('backend').sort(),files.slice().sort());
assert.equal(files.length,new Set(files).size);
const names=[...source().matchAll(/^function\s+(\w+)\(/gm)].map(m=>m[1]);
assert.equal(names.length,new Set(names).size);
for(const order of [files,files.slice().reverse(),files.slice().sort()]){
 const ctx=vm.createContext({});
 for(const f of order) vm.runInContext(fs.readFileSync('backend/'+f,'utf8'),ctx,{filename:f});
 for(const n of names) assert.equal(typeof ctx[n],'function',n);
 assert.equal(vm.runInContext('APP_VERSION',ctx),'18.0-test39');
}
console.log(`${files.length} modules; ${names.length} unique functions; three load orders passed`);
