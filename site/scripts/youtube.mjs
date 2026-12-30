import {readFile,writeFile,rename} from 'node:fs/promises';
import {setTimeout as pause} from 'node:timers/promises';
import featured from '../src/featured.json' with {type:'json'};

export const channel='UCAh-qiN4BV84ov1ZLfaPCgQ';
const catalog=new URL('../data/videos.json',import.meta.url);
const valid=id=>typeof id==='string' && /^[\w-]{11}$/.test(id);
const youtube='https://www.youtube.com/';
const key=s=>s.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]/gu,'');

export function videoIds(body=''){
  const ids=new Set();
  for(const [raw] of body.matchAll(/https?:\/\/[^\s<>"'()\[\]　]+/gi)){
    let u;
    try{u=new URL(raw.replaceAll('&amp;','&'))}catch{continue}
    const path=u.pathname.split('/');
    let id;
    if(u.hostname==='youtu.be')id=path[1];
    else if(/^(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com$/.test(u.hostname)){
      if(path[1]==='watch')id=u.searchParams.get('v');
      if(['embed','shorts','live'].includes(path[1]))id=path[2];
    }
    if(valid(id))ids.add(id);
  }
  for(const [,id] of body.matchAll(/@\[youtube\]\(([\w-]{11})\)/gi))ids.add(id);
  return [...ids];
}

export function references(desc){
  return [...new Set(Array.from(desc.matchAll(/https?:\/\/qiita\.com\/shirok\/items\/([a-f\d]{20})(?![\da-z])/gi),m=>m[1].toLowerCase()))];
}

// Use SAX in strict mode: descriptions may contain escaped markup and CDATA.
export async function parseFeed(xml){
  const {default:sax}=await import('sax');
  const parser=sax.parser(true,{strictEntities:true});
  const result=new Map(), stack=[];
  let entry=null;
  parser.ondoctype=()=>{throw Error('Unexpected document type')};
  parser.onopentag=({name})=>{
    stack.push(name);
    if(name==='entry')entry={};
  };
  parser.ontext=parser.oncdata=text=>{
    if(!entry)return;
    const tag=stack.at(-1);
    if(!['title','published','yt:channelId','yt:videoId','media:description'].includes(tag))return;
    if(tag==='title'&&stack.at(-2)!=='entry')return;
    entry[tag]=(entry[tag]||'')+text;
  };
  parser.onclosetag=name=>{
    stack.pop();
    if(name!=='entry')return;
    const id=entry['yt:videoId']?.trim();
    const title=entry.title?.trim();
    const published=entry.published?.trim();
    if(entry['yt:channelId']?.trim()!==channel||!valid(id)||!title||!Number.isFinite(Date.parse(published)))throw Error('Invalid YouTube entry');
    result.set(id,{id,title,published,refs:references(entry['media:description']||'')});
    entry=null;
  };
  parser.write(xml).close();
  if(!result.size)throw Error('No videos in feed');
  return [...result.values()];
}

async function latest(){
  let failure;
  for(const path of ['feeds/videos.xml','xml/feeds/videos.xml','feeds/videos.xml']){
    try{
      const res=await fetch(youtube+path+'?channel_id='+channel,{signal:AbortSignal.timeout(16000)});
      if(!res.ok)throw Error('YouTube feed HTTP '+res.status);
      return await parseFeed(await res.text());
    }catch(err){failure=err;await pause(1000)}
  }
  throw failure;
}

export function ourChannel(author){
  try{
    const url=new URL(author);
    return ['www.youtube.com','youtube.com'].includes(url.hostname) &&
      ['/channel/'+channel,'/@shirokblog','/c/shirokblog'].includes(url.pathname.replace(/\/$/,''));
  }catch{return false}
}

async function lookup(id){
  const url=new URL('oembed',youtube);
  url.searchParams.set('url',youtube+'watch?v='+id);
  url.searchParams.set('format','json');
  const res=await fetch(url,{signal:AbortSignal.timeout(9000)});
  if([401,404,410].includes(res.status))return null;
  if(!res.ok)throw Error('YouTube metadata HTTP '+res.status);
  const meta=await res.json();
  if(!ourChannel(meta.author_url)||!meta.title?.trim())return null;
  return meta.title.trim();
}

export function associate(video,articles,mentions,manual){
  const known=ids=>ids.filter(id=>articles.some(a=>a.id===id));
  const pin=manual.get(video.id);
  if(pin&&known([pin]).length)return {article:pin,via:'manual'};
  const cited=known(video.refs||[]);
  const embedded=known(mentions.get(video.id)||[]);
  const mutual=embedded.filter(id=>cited.includes(id));
  if(mutual.length===1)return {article:mutual[0],via:'both'};
  if(cited.length&&embedded.length)return {};
  if(cited.length===1)return {article:cited[0],via:'description'};
  if(embedded.length===1&&!cited.length)return {article:embedded[0],via:'article'};
  if(cited.length||embedded.length)return {};
  const title=key(video.title);
  if(title.length<15)return {};
  const same=articles.filter(a=>key(a.title)===title);
  return same.length===1?{article:same[0].id,via:'title'}:{};
}

export async function assemble({articles,mentions,old,feed,resolve=lookup,pins=featured}){
  const manual=new Map(Object.entries(pins).filter(([,p])=>valid(p.video)).map(([id,p])=>[p.video,id]));
  const prior=new Map(old.map(v=>[v.id,v]));
  const fresh=new Map(feed.map(v=>[v.id,v]));
  const ids=[...new Set([...fresh.keys(),...manual.keys(),...mentions.keys(),...prior.keys()])].filter(valid);
  const videos=[];
  let unavailable=0,failures=0;
  // Limit concurrency when validating historical article links.
  let cursor=0;
  async function worker(){
    while(cursor<ids.length){
      const id=ids[cursor++];
      let video=fresh.get(id);
      if(!video){
        const cache=prior.get(id);
        try{
          const title=await resolve(id);
          if(!title){unavailable++;continue}
          video={id,title,published:cache?.published||null,refs:cache?.refs||[]};
        }catch{
          failures++;
          const pinned=articles.find(a=>a.id===manual.get(id));
          if(!cache&&!pinned)continue;
          video={id,title:cache?.title||pinned.title,published:cache?.published||null,refs:cache?.refs||[]};
        }
      }
      const match=associate(video,articles,mentions,manual);
      videos.push({...video,...match});
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  const dates=new Map(articles.map(a=>[a.id,a.created_at]));
  const stamp=v=>Date.parse(v.published||dates.get(v.article))||0;
  videos.sort((a,b)=>stamp(b)-stamp(a)||a.id.localeCompare(b.id));
  return {videos,unavailable,failures};
}

export async function syncVideos(articles,mentions){
  let old=[];
  try{old=JSON.parse(await readFile(catalog,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
  let feed;
  try{feed=await latest()}catch(e){
    if(!old.length)throw e;
    console.warn('::warning::YouTube feed unavailable. Reusing verified video metadata.');
    feed=old.map(({id,title,published,refs})=>({id,title,published,refs}));
  }
  const {videos,unavailable,failures}=await assemble({articles,mentions,old,feed});
  if(!videos.length)throw Error('Empty video catalog');
  const linked=videos.filter(v=>v.article);
  const stats=Object.groupBy(linked,v=>v.via);
  const tmp=new URL(catalog.href+'.tmp');
  await writeFile(tmp,JSON.stringify(videos,null,2)+'\n');
  await rename(tmp,catalog);
  console.log('YouTube catalog: feed='+feed.length+' total='+videos.length+' linked='+linked.length+
    ' articles='+new Set(linked.map(v=>v.article)).size+' unmatched='+(videos.length-linked.length)+
    ' excluded='+unavailable+' transient='+failures,
    Object.fromEntries(Object.entries(stats).map(([name,rows])=>[name,rows.length])));
  if(failures)console.warn('::warning::Some historical video links could not be verified. Known entries were retained.');
}
