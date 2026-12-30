import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
import assert from 'node:assert/strict';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
const home=await read('dist/index.html');
const archive=await read('dist/archive/index.html');
const rows=JSON.parse(await read('data/qiita.json'));
const payload=home.match(/<script[^>]*\bid="catalog"[^>]*>([\s\S]*?)<\/script>/);
assert.ok(payload,'missing catalog');
const posts=JSON.parse(payload[1]);
assert.deepEqual(posts.map(p=>p.id),rows.map(r=>r.id));
assert.ok(posts.length>0);
assert.equal(new Set(posts.map(p=>p.id)).size,posts.length);
for(const p of posts)assert.ok(archive.includes(p.url),'missing '+p.url);
assert.ok(home.includes('id="month"')&&home.includes('id="cards"'));
const script=Array.from(home.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)).find(m=>m[1].includes('function showArtwork'));
assert.ok(script,'missing JS');
new Script(script[1]);
console.log('Verified home and archive for '+rows.length+' public posts');

const movies=JSON.parse(home.match(/<script[^>]*\bid="video-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
const source=JSON.parse(await read('data/videos.json'));
assert.deepEqual(movies.map(v=>v.id),source.map(v=>v.id));
assert.equal(new Set(movies.map(v=>v.id)).size,movies.length);
assert.ok(movies.length>0);
for(const video of movies){
  assert.ok(/^[\w-]{11}$/.test(video.id)&&video.title.length);
  if(!video.article)continue;
  assert.ok(posts.some(p=>p.id===video.article&&p.videoIds.includes(video.id)));
  assert.ok(archive.includes('watch?v='+video.id));
}
for(const post of posts){
  for(const id of post.videoIds)assert.ok(movies.some(v=>v.id===id&&v.article===post.id));
}
console.log('Verified '+movies.length+' videos and '+movies.filter(v=>v.article).length+' links both ways');
