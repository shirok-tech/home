// Use the approved offline mockup as the source of the four WebP images.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const html=await readFile(new URL('../../preview/index.html',import.meta.url),'utf8');
const folder=new URL('../public/art/',import.meta.url);
await mkdir(folder,{recursive:true});
for(const name of ['scene','season-1','season-2','season-3']){
  const prefix=name==='scene'?'id="scene" src="':'id="'+name+'">';
  const raw=html.split(prefix)[1]?.match(/^data:image\/webp;base64,([A-Za-z0-9+/=]+)/)?.[1];
  if(!raw)throw Error('Missing artwork '+name);
  const data=Buffer.from(raw,'base64');
  if(data.toString('ascii',8,12)!=='WEBP'||data.readUInt32LE(4)+8!==data.length)throw Error('Invalid artwork '+name);
  await writeFile(new URL(name+'.webp',folder),data);
}
