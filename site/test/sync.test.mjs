import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {collect,sync} from '../scripts/sync.mjs';

const item=i=>({id:i.toString(16).padStart(20,'0'),user:{id:'shirok'},private:false,title:'計測 '+i,
 tags:[{name:'OCI'}],created_at:new Date(1700000000000+i*1000).toISOString(),updated_at:'2026-12-15T08:00:00+09:00',body:'do not store',rendered_body:'html'});
for(const total of [1,100,201,279,300]){
 test('collect '+total+' unique public items',async()=>{
  const calls=[];
  const data=await collect(async p=>{
    calls.push(p);
    const offset=(p-1)*100;
    return {total,items:Array.from({length:Math.min(100,total-offset)},(_,i)=>item(i+offset))};
  });
  assert.equal(data.length,total);
  assert.equal(data[0].id,item(total-1).id);
  assert.equal(calls.length,Math.ceil(total/100));
  assert.deepEqual(Object.keys(data[0]).sort(),['created_at','id','tags','title','updated_at']);
 });
}
test('reject duplicate, partial, private, wrong author and unknown count',async()=>{
 for(const page of [{total:2,items:[item(1),item(1)]},{total:2,items:[item(2)]},
  {total:1,items:[{...item(1),private:true}]},{total:1,items:[{...item(1),user:{id:'another'}}]},
  {total:null,items:[item(2)]},{total:0,items:[]}]){
  await assert.rejects(collect(async()=>page));
 }
});
test('retain existing snapshot on failure and replace on success',async t=>{
 const folder=await mkdtemp(join(tmpdir(),'qiita-'));
 t.after(()=>rm(folder,{recursive:true,force:true}));
 const file=pathToFileURL(join(folder,'out.json'));
 await writeFile(file,'old');
 await assert.rejects(sync(async()=>{throw Error('offline')},file));
 assert.equal(await readFile(file,'utf8'),'old');
 await sync(async()=>({total:1,items:[item(3)]}),file);
 assert.equal(JSON.parse(await readFile(file,'utf8'))[0].id,item(3).id);
});
