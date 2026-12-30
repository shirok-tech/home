import {videoIds,syncVideos} from './youtube.mjs';
import {mkdir, writeFile, rename, rm} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

const pageSize=100;
const target=new URL('../data/qiita.json',import.meta.url);

async function fetchPage(page) {
  const url=new URL('https://qiita.com/api/v2/users/shirok/items');
  url.searchParams.set('page',page);
  url.searchParams.set('per_page',pageSize);
  for(let attempt=0;attempt<3;attempt++){
    try{
      const res=await fetch(url,{headers:{Accept:'application/json','User-Agent':'shirok-tech-lab/2.0'},signal:AbortSignal.timeout(45000)});
      if(!res.ok){
        const err=new Error('Qiita HTTP '+res.status+' on page '+page);
        err.stop=res.status<500&&res.status!==429;
        err.delay=Number(res.headers.get('retry-after'))||0;
        throw err;
      }
      const count=res.headers.get('total-count');
      return {items:await res.json(),total:count===null?null:Number(count)};
    }catch(e){
      if(e.stop||attempt===2||e.delay>60)throw e;
      await sleep(1000*Math.max(e.delay||0,2**(attempt+1)));
    }
  }
}

function pick(item){
  const {id,title,tags,created_at,updated_at}=item;
  if(!/^[0-9a-f]{20}$/.test(id)||!title?.trim()||item.user?.id!=='shirok'||
     item.private!==false||item.group?.private===true||
     !Array.isArray(tags)||!Number.isFinite(Date.parse(created_at))||!Number.isFinite(Date.parse(updated_at))){
    throw Error('Unexpected or non-public Qiita item');
  }
  return {id,title,tags:tags.map(t=>t.name).filter(t=>typeof t==='string'),created_at,updated_at};
}

export async function collect(getPage=fetchPage,mentions=new Map()){
  const rows=new Map();
  let expected=null;
  for(let page=1;page<=100;page++){
    const {items,total}=await getPage(page);
    if(!Array.isArray(items)||items.length>pageSize)throw Error('Invalid result on page '+page);
    if(total!==null){
      if(!Number.isSafeInteger(total)||total<1||total>100*pageSize)throw Error('Invalid total-count');
      if(expected!==null&&expected!==total)throw Error('Qiita count changed during sync');
      expected=total;
    }
    for(const raw of items){
      const row=pick(raw);
      if(rows.has(row.id))throw Error('Duplicate ID across pages, retry sync');
      rows.set(row.id,row);
      for(const video of videoIds((raw.body||'')+'\n'+(raw.rendered_body||''))){
        const list=mentions.get(video)||[];
        list.push(row.id);
        mentions.set(video,list);
      }
    }
    if(items.length<pageSize||rows.size===expected){
      if(!rows.size||(expected!==null&&rows.size!==expected))throw Error('Missing articles');
      if(expected===null)throw Error('Cannot verify total-count');
      return [...rows.values()].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||a.id.localeCompare(b.id));
    }
  }
  throw Error('Qiita pagination limit reached');
}

export async function sync(getPage=fetchPage,file=target){
  const mentions=new Map();
  const articles=await collect(getPage,mentions);
  if(file===target)await syncVideos(articles,mentions);
  const tmp=new URL(file.href+'.'+process.pid+'.tmp');
  await mkdir(new URL('.',file),{recursive:true});
  try{
    await writeFile(tmp,JSON.stringify(articles,null,2)+'\n',{flag:'wx'});
    await rename(tmp,file);
  }finally{await rm(tmp,{force:true})}
  console.log('Qiita verified '+articles.length+' unique public articles ('+Math.ceil(articles.length/pageSize)+' pages), newest '+articles[0].created_at);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await sync();
