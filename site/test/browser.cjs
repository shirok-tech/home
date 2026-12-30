// Exercise the built site over HTTP without using live OCI or external media.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const rows = require('../data/qiita.json');
const videos = require('../data/videos.json');

async function run() {
  const browser = await chromium.launch({executablePath:process.env.LAB_CHROME || undefined});
  const server = http.createServer(async (req,res)=>{
    const path=req.url==='/'?'/index.html':req.url;
    if(!/^\/(?:(?:archive\/)?index\.html|art\/(?:scene|season-[123])\.webp)$/.test(path)){
      res.writeHead(404);res.end();return;
    }
    try{
      const data=await fs.readFile('dist'+path);
      res.writeHead(200,{'content-type':path.endsWith('webp')?'image/webp':'text/html; charset=utf-8'});
      res.end(data);
    }catch{res.writeHead(500);res.end()}
  });
  try {
    await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
    const origin='http://127.0.0.1:'+server.address().port;
    for(const [width,height] of [[1440,900],[390,844]]){
      const page=await browser.newPage({viewport:{width,height},timezoneId:'America/Los_Angeles',reducedMotion:'reduce'});
      console.log('Checking '+width+'px');
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
      page.setDefaultTimeout(9000);
      await page.clock.setFixedTime(new Date('2026-12-31T15:01:00Z'));
      await page.goto(origin,{waitUntil:'domcontentloaded'});
      const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width);
      await fit();
      assert.equal(await page.locator('#cards > *').count(),Math.min(6,rows.length));
      assert.match(await page.locator('#scene').getAttribute('alt'),/^1月/);
      await page.click('#month-prev');
      assert.equal(await page.inputValue('#month'),'12');
      await page.click('#month-next');
      assert.equal(await page.inputValue('#month'),'1');
      for(const m of ['0','1','4','5','8','9','12','auto']){
        await page.selectOption('#month',m);
        await page.waitForFunction(()=>{
          const img=document.getElementById('scene');
          return img.complete && img.naturalWidth>0;
        });
        assert.ok((await page.locator('#lab-art').boundingBox()).width>100);
      }
      await page.click('#theme');
      assert.ok(await page.locator('html.light').count());
      if(rows.length>6){
        await page.click('#more');
        assert.equal(await page.locator('#cards > *').count(),Math.min(12,rows.length));
      }
      await page.fill('#query','Oracle Spatial');
      await page.press('#query','Enter');
      const spatial=rows.filter(r=>r.title.includes('Oracle Spatial'));
      for(const p of spatial.slice(0,3))assert.ok(await page.locator('#cards a[href$="'+p.id+'"]').count());
      await page.fill('#query','shirok-no-such-match-99999');
      await page.press('#query','Enter');
      assert.equal(await page.locator('#cards > *').count(),0);
      await page.click('#info button');
      await page.click('#filters button:has-text("Database")');
      assert.ok(await page.locator('#cards > *').count()>0);
      await fit();
      await page.click('#info button');
      await page.check('#has-film');
      const linked=videos.filter(v=>v.article);
      assert.ok(linked.length);
      assert.ok(await page.locator('#cards > *').count()>0);
      for(const a of await page.locator('#cards > *').all()){
        const target=await a.locator('a.with-video').getAttribute('href');
        const url=await a.locator('a.related').first().getAttribute('href');
        assert.ok(linked.some(v=>target.endsWith(v.article)&&url.endsWith(v.id)));
      }
      await page.uncheck('#has-film');
      assert.equal(await page.locator('#movies > *').count(),Math.min(videos.length,4));
      if(videos.length>4){
        await page.click('#film-more');
        assert.equal(await page.locator('#movies > *').count(),Math.min(videos.length,8));
      }
      await page.fill('#film-query','no-match-12345-not-a-movie');
      assert.equal(await page.locator('#movies > *').count(),0);
      const pair=linked[0];
      await page.fill('#film-query',pair.title);
      const result=page.locator('#movies > article').filter({has:page.locator('a[href$="'+pair.id+'"]')}).first();
      assert.ok((await result.locator('.related').getAttribute('href')).endsWith(pair.article));
      await fit();
      await page.click('.catalog-note a');
      assert.equal(await page.locator('.archive-movie').count(),linked.length);
      console.log('Video navigation OK '+width+'px: '+videos.length+' videos, '+linked.length+' linked');
      assert.equal(await page.locator('.archive article').count(),rows.length);
      await fit();
      assert.deepEqual(errors,[]);
      console.log('Chromium '+width+'px OK: search, categories, JST, artwork, theme, archive '+rows.length);
      await page.close();
    }
  }finally{server.close();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
