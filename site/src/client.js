'use strict';
const $=s=>document.querySelector(s);
const el=(tag,cls='',txt='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n};
const root=document.documentElement;
// Japanese calendar months, regardless of the visitor's local timezone.
const picker=$('#month'), scene=$('#scene');
const jst=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tokyo',month:'numeric'});
const baseArt=scene.src;
const illustrations=['SQLの実行計画を見比べる','初日の出と鏡餅を背に検証する','雪の夜にココアで一息つく','ミモザのそばで基板を調べる','桜の花びらを指先で受ける','こいのぼりと上昇グラフを指す','雨と紫陽花を背景に考え込む','七夕の星をデータベースの形につなぐ','浴衣とうちわで花火を楽しむ','月見団子を前に満月を見上げる','魔女の帽子でキーボードを打つ','紅葉を背に眼鏡をかけて記録する','サンタ帽をかぶって地球を眺める'];
let displayed=-1;
function shownMonth(now=new Date()){
 return picker.value==='auto'?Number(jst.format(now)):Number(picker.value);
}
function showArtwork(now=new Date()){
 const m=shownMonth(now);
 $('#current-month').textContent='今月（自動）・'+jst.format(now)+'月';
 if(m===displayed)return;
 const group=Math.ceil(m/4);
 scene.classList.toggle('sheet',m!==0);
 scene.style.setProperty('--panel',m ? ((m-1)%4)*100/3+'%' : '50%');
 scene.alt=(m?m+'月、':'')+illustrations[m]+'ずんだもん';
 if(Math.ceil(displayed/4)!==group||displayed<0)scene.src=group ? './art/season-'+group+'.webp' : baseArt;
 displayed=m;
}
function stepMonth(dir){
 const m=shownMonth()||Number(jst.format(new Date()));
 picker.value=String((m+dir+11)%12+1);
 showArtwork();
}
picker.onchange=()=>showArtwork();
$('#month-prev').onclick=()=>stepMonth(-1);
$('#month-next').onclick=()=>stepMonth(1);
let wake;
function checkCalendar(){
 clearTimeout(wake);
 const now=new Date(),day=86400000;
 showArtwork(now);
 wake=setTimeout(checkCalendar,day-((now.getTime()+9*3600000)%day)+25);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkCalendar()});
addEventListener('pageshow',checkCalendar);
checkCalendar();

function theme(light){
 root.classList.toggle('light',light);
 $('#theme').setAttribute('aria-label',(light?'ダーク':'ライト')+'モードに切り替え');
 $('#theme use').setAttribute('href',light?'#moon':'#sun');
 try{localStorage.setItem('lab-theme',light?'light':'dark')}catch{}
}
$('#theme').onclick=()=>theme(!root.classList.contains('light'));
function openMenu(v){$('#nav').classList.toggle('open',v);$('#menu').setAttribute('aria-expanded',v)}
$('#menu').onclick=()=>openMenu(!$('#nav').classList.contains('open'));
$('#nav').onclick=()=>openMenu(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape')openMenu(false)});
const nav=[...document.querySelectorAll('nav a')];
function highlight(){
 let n=nav.filter(a=>$(a.hash).getBoundingClientRect().top<130).pop()||nav[0];
 if(window.scrollY+innerHeight>=document.documentElement.scrollHeight-2)n=nav.at(-1);
 nav.forEach(a=>a.classList.toggle('on',a===n))
}
addEventListener('scroll',highlight,{passive:true});
// Procedural artwork for the article cards.
function paint(canvas,scale,seed){
 const c=canvas.getContext('2d');
 c.setTransform(scale,0,0,scale,0,0);
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function dot(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 function line(pts,col,w=1,fill=false){
   c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
   if(fill){c.fillStyle=col;c.fill()}else{c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 }
 function grad(x,y,x2,y2,...cols){
  const g=c.createLinearGradient(x,y,x2,y2);cols.forEach((s,i)=>g.addColorStop(i/(cols.length-1),s));return g
 }
 function glow(x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');rect(x-r,y-r,2*r,2*r,g)}
 return {c,rand,rect,dot,line,grad,glow};
}
let light=false;try{light=localStorage.getItem('lab-theme')==='light'}catch{}
theme(light);
const posts=JSON.parse($('#catalog').textContent);
function cover(p){
 const box=el('div','art'),canvas=el('canvas'),title=el('strong','',p.label);
 canvas.width=800;canvas.height=400;canvas.setAttribute('aria-hidden',true);
 title.prepend(el('small','',p.cap));box.append(canvas,title);
 const {c,rect,line,grad,glow,dot,rand}=paint(canvas,1,p.id.charCodeAt(0)*21+p.id.charCodeAt(1));
 const {sin,cos,PI}=Math;
 if(p.art===2){
  rect(0,0,800,400,grad(0,100,800,100,'#06232f','#126072','#44cbb1'));
  for(let i=0;i<114;i++){
   const pts=[];
   for(let y=0;y<=405;y+=4){
    const x=317+i*6+95*cos(y/83+i/27)+34*sin(y/53-i/19)+17*sin(y/23+i/7)+5*sin(y/7+i/4);
    pts.push([x,y])
   }
   if(i===15)line([...pts,[800,405],[800,0]],grad(360,300,800,0,'#1a9982','#024942','#0d7660'),1,true);
   line(pts,i===15?'#c5fff1':i%5?'#8cffdf55':'#b6ffd799',i===15?5:1.2)
  }
  for(let [x,y] of [[604,170],[485,235],[659,295],[722,117],[523,93]]){
   glow(x,y,48,'#ffb35099');dot(x,y,12,'#ff9554');dot(x,y,6,'#fff');
   c.strokeStyle='#ffe5a9';c.beginPath();c.arc(x,y,21,0,2*PI);c.stroke()
  }
 }else if(p.art===1){
  rect(0,0,800,400,grad(0,0,800,390,'#07194d','#0966aa','#1dbbf4'));
  glow(589,174,207,'#c9fdffba');
  for(let i=0;i<170;i++)dot(rand()*800,rand()*400,rand()*3,'#d9fbff99');
  for(let i=0;i<6;i++){
   c.save();c.translate(599,181);c.rotate(i*PI/3+.17);
   for(const [w,col] of [[22,'#53dcff'],[13,'#eaffff'],[4,'#a7efff']]){
    line([[0,0],[154,0]],col,w);
    for(let j of [62,101])line([[j+41,-46],[j,0],[j+41,46]],col,w)
   }
   c.restore()
  }
 }else{
  rect(0,0,800,400,grad(60,400,790,0,'#120f39',p.art?'#003a66':'#39216e','#111330'));
  glow(580,189,230,p.art?'#39ccff80':'#a04dff99');
  const points=[];
  for(let i=0;i<470;i++){
   const a=rand()*6.29,r=185*Math.sqrt(rand()),x=578+r*cos(a),y=186+r*sin(a);
   for(let [X,Y] of points)if((X-x)**2+(Y-y)**2<1090)line([[X,Y],[x,y]],'#b3dfff61',1.4);
   points.push([x,y]);
  }
  for(let [x,y] of points){
   const r=rand()**6*5+1;glow(x,y,r*5,rand()<.5?'#43eeffbb':'#ed98ffcc');dot(x,y,r,'#c9ffff')
  }
  for(let j=0;j<38;j++){
   let pts=[];for(let x=0;x<800;x+=6)pts.push([x,185+sin(x*.01+j*.026)*91+cos(x*.018)*j*1.4]);
   line(pts,j%4?'#4edfff6b':'#f8a7ffb0',1.5)
  }
 }
 rect(0,0,570,400,grad(0,350,490,80,'#030d23db','#04061a75','#02062400'));
 return box
}
function link(href,cls,txt){
 const a=el('a',cls,txt);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a
}
const movies=JSON.parse($('#video-data').textContent);
const movieById=new Map(movies.map(v=>[v.id,v]));
const postById=new Map(posts.map(p=>[p.id,p]));
const watch=id=>'https://www.youtube.com/watch?v='+id;
function card(p){
 const a=link(p.url,'card'),d=el('div','detail'),m=el('div','meta'),t=el('div','taglist');
 m.append(el('b','',p.category),el('time','',p.date+'  ↗'));
 p.tags.slice(0,5).forEach(tag=>t.append(el('span','',tag)));
 d.append(m,el('h3','',p.title),t);a.append(cover(p),d);
 if(!p.videoIds.length)return a;
 const frame=el('article','card');a.className='with-video';
 frame.append(a);
 p.videoIds.forEach((id,i)=>{
   const movie=link(watch(id),'related','▶　解説動画を見る'+(p.videoIds.length>1?' '+(i+1):''));
   movie.title=movieById.get(id).title;
   frame.append(movie)
 });
 return frame
}
let cat='すべて',q='';
const norm=s=>s.normalize('NFKC').toLowerCase();
const words=posts.map(p=>norm([p.title,...p.tags,p.label,p.cap,p.category,...p.videoIds.map(id=>movieById.get(id).title)].join(' ')));
let matches=[],visible=0;
function appendPage(){
 const chunk=matches.slice(visible,visible+6);
 $('#cards').append(...chunk.map(card));
 visible+=chunk.length;
 $('#more').hidden=visible>=matches.length;
 $('#more').textContent='もっと見る（'+visible+' / '+matches.length+'） ↓';
}
function render(){
 const terms=norm(q).trim().split(/\s+/);
 matches=posts.filter((p,i)=>(!$('#has-film').checked||p.videoIds.length)&&(cat==='すべて'||cat===p.category)&&terms.every(w=>words[i].includes(w)));
 visible=0;
 $('#cards').replaceChildren();
 appendPage();
 $('#info').hidden=!q&&cat==='すべて'&&!$('#has-film').checked;
 $('#info').replaceChildren(document.createTextNode((q?'「'+q+'」 ':'')+matches.length+' 件　'));
 const clear=el('button','outline','条件をクリア');clear.onclick=()=>{$('#has-film').checked=false;search('')};$('#info').append(clear);
 if(!matches.length)$('#info').append('　',link('https://qiita.com/search?q='+encodeURIComponent('user:shirok '+q),'out','Qiitaで探す ↗'));
 for(const b of $('#filters').children)b.setAttribute('aria-pressed',cat===b.textContent)
}
for(const category of ['すべて','Database','Cloud','AI / RAG','Network','Tools','Other']){
 if(category!=='すべて'&&!posts.some(p=>p.category===category))continue;
 const b=el('button','',category);
 b.onclick=()=>{cat=category;render()};$('#filters').append(b)
}
$('#more').onclick=appendPage;
$('#has-film').onchange=render;
function search(s){
 $('#query').value=s;q=s.trim();cat='すべて';dismiss();render();$('#articles').scrollIntoView()
}
$('#search').onsubmit=e=>{e.preventDefault();search($('#query').value)};
$('#query').oninput=e=>{if(!e.target.value&&q){q='';render()}};
for(const b of document.querySelectorAll('.hints button'))b.onclick=()=>search(b.textContent);
function filmCard(v){
 const post=postById.get(v.article);
 const frame=el('article','card');
 const a=link(watch(v.id),'');
 const art=cover(post||{id:v.id,art:3,label:'YouTube',cap:'SHIROK TECH LAB'});
 const img=el('img');
 img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
 img.onerror=()=>img.remove();
 img.onload=()=>{if(img.naturalWidth<200)img.remove();else art.querySelector('strong').hidden=true};
 img.src='https://i.ytimg.com/vi/'+v.id+'/hqdefault.jpg';
 art.append(img,el('span','play','▶'));
 a.append(art);
 if(v.date)a.append(el('time','',v.date));
 a.append(el('h3','',v.title));
 frame.append(a);
 if(post)frame.append(link(post.url,'related','元の記事を読む ↗'));
 return frame
}
let films=[],shown=0;
function showFilms(){
 const batch=films.slice(shown,shown+4);
 $('#movies').append(...batch.map(filmCard));
 shown+=batch.length;
 $('#film-more').hidden=shown>=films.length;
 $('#film-more').textContent='動画をもっと見る（'+shown+' / '+films.length+'） ↓';
}
function findFilms(){
 const terms=norm($('#film-query').value).trim().split(/\s+/);
 films=movies.filter(v=>{
   const p=postById.get(v.article);
   const hay=norm([v.title,p?.title,...(p?.tags||[]),p?.label,p?.cap].join(' '));
   return terms.every(w=>hay.includes(w))
 });
 const n=films.filter(v=>v.article).length;
 $('#film-status').textContent=films.length?'動画 '+films.length+' 本　うち記事付き '+n+' 本':'該当する動画がありません';
 $('#movies').replaceChildren();shown=0;showFilms()
}
$('#film-query').oninput=findFilms;
$('#film-more').onclick=showFilms;
findFilms();render();highlight();
const ASK_ENDPOINT = "https://ma27s6tvglwhdaarmn6wp3zu6i.apigateway.us-chicago-1.oci.customer-oci.com/rag/ask";
let pending;
function dismiss(){pending?.abort();$('#response').hidden=true}
$('#close').onclick=()=>{dismiss();$('#query').focus()};
$('#ask').onclick=async()=>{
 const question=$('#query').value.trim();
 if(!question){$('#query').focus();$('#query').placeholder='例：RAGの検索はなぜ外れる？';return}
 pending?.abort();
 const request=pending=new AbortController(),timer=setTimeout(()=>request.abort(),30000);
 const result=$('#response'),answer=$('#answer'),refs=$('#refs');
 result.hidden=false;refs.replaceChildren();answer.textContent='「'+question+'」を記事から調べています…';result.scrollIntoView();
 try{
  const res=await fetch(ASK_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,top:5}),signal:request.signal});
  if(!res.ok)throw Error();
  const data=await res.json();
  if(request!==pending)return;
  if(typeof data.answer!=='string'||!data.answer.trim())throw Error();
  const seen=new Set();
  for(const src of [...(data.citations||[]),...(data.matches||[])]){
   let url;try{url=new URL(src.url)}catch{continue}
   if(url.protocol!=='https:'||seen.has(url.href))continue;
   seen.add(url.href);
   const a=link(url.href,'',String(src.title||url.hostname)+' ↗');
   if(src.snippet)a.append(el('small','',String(src.snippet).slice(0,220)));
   refs.append(a)
  }
  answer.textContent=seen.size?question+'\n\n'+data.answer+'\n\n参考記事':'出典を確認できませんでした。キーワードで記事を検索してください。'
 }catch{
  if(request!==pending)return;
  answer.textContent='AIに接続できませんでした。記事のキーワード検索は引き続き利用できます。';
  const b=el('button','outline','同じ言葉で記事を検索');b.onclick=()=>search(question);refs.replaceChildren(b)
 }finally{clearTimeout(timer)}
};
