import {test} from 'node:test';
import assert from 'node:assert/strict';
import {videoIds,channel,ourChannel,parseFeed,associate,assemble,references} from '../scripts/youtube.mjs';
import {collect} from '../scripts/sync.mjs';

const id='45j1ipxsiGs';
const a='0025a3811a6b01f4ff6e', b='02dc0a759b0fdd5e3148';
const title='Oracle Spatial 道路照明灯の点検候補を検証してみた';
const articles=[{id:a,title},{id:b,title:'海岸距離を計算'}];

test('only video IDs from real YouTube links, no duplicated embeds',()=>{
 const raw='https://youtu.be/'+id+'?si=x https://www.youtube.com/watch?x=1&amp;v='+id+
  ' <iframe src="https://www.youtube-nocookie.com/embed/f3aBNQdLN2o?si=123"></iframe>'+
  ' https://youtube.com.evil.test/watch?v=abcdefghijk https://youtube.com/playlist?list=abcdefghijk';
 assert.deepEqual(videoIds(raw),[id,'f3aBNQdLN2o']);
 assert.deepEqual(videoIds('@[youtube]('+id+') https://youtube.com/shorts/'+id),[id]);
 assert.deepEqual(references('https://qiita.com/other/items/'+a+' https://qiita.com/shirok/items/'+b+'?ref=1'),[b]);
 assert.ok(ourChannel('https://www.youtube.com/@shirokblog'));
 assert.ok(!ourChannel('https://www.youtube.com/@shirokblog2'));
});
test('Qiita markup discarded after extracting ID',async()=>{
 const mentions=new Map();
 const result=await collect(async()=>({total:1,items:[{id:a,title,tags:[],user:{id:'shirok'},private:false,
  body:'https://youtu.be/'+id,rendered_body:'<iframe src="https://youtube.com/embed/'+id+'"></iframe>',
  created_at:'2026-01-01',updated_at:'2026-01-02'}]}),mentions);
 assert.deepEqual(mentions.get(id),[a]);
 assert.ok(!('body' in result[0]));
});
test('channel-scoped feed handles escaped text and CDATA',async()=>{
 const xml='<feed><entry><yt:videoId>'+id+'</yt:videoId><yt:channelId>'+channel+
  '</yt:channelId><title>SQL &amp; OCI</title><published>2026-12-01T00:00:00Z</published><media:group><media:description><![CDATA[https://qiita.com/shirok/items/'+a+']]></media:description></media:group></entry></feed>';
 const [v]=await parseFeed(xml);
 assert.equal(v.title,'SQL & OCI');assert.deepEqual(v.refs,[a]);
 await assert.rejects(parseFeed(xml.replace(channel,'another')));
 await assert.rejects(parseFeed('<feed/>'));
});
test('conflicts remain unlinked and explicit overrides win',()=>{
 const v={id,title,refs:[a]};
 const match=(ids,refs=[a],pins=[])=>associate({...v,refs},articles,new Map([[id,ids]]),new Map(pins));
 assert.equal(match([a]).via,'both');
 assert.equal(match([b]).article,undefined);
 assert.equal(match([a],[b],[[id,a]]).via,'manual');
 assert.equal(match([a,b],[a,b]).article,undefined);
 assert.equal(match([],[]).via,'title');
 assert.equal(match([b],[]).via,'article');
 assert.equal(match([]).via,'description');
});
test('exclude external videos, preserve unmatched feed entries and cached metadata on transient errors',async()=>{
 const old=[{id,title,published:null,refs:[]}];
 const feed=[{id:'01234567890',title:'独立動画',published:'2026-12-01T00:00:00Z',refs:[]}];
 const result=await assemble({articles,old,feed,mentions:new Map([[id,[a]],['abcdefghijk',[b]]]),pins:{},
  resolve:async key=>{if(key===id)throw Error('timeout');return null}});
 assert.equal(result.videos.length,2);
 assert.equal(result.videos.find(v=>v.id===id).article,a);
 assert.equal(result.videos.find(v=>v.id==='01234567890').article,undefined);
 assert.equal(result.unavailable,1);assert.equal(result.failures,1);
});
