// Design-frame rendering, not an E2E product test or device-performance audit.
import {chromium} from 'playwright-core';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const root=new URL('.',import.meta.url).pathname;
const base=process.env.REVIEW_URL||'http://localhost:4440/';
const browser=await chromium.connectOverCDP('http://localhost:29229');
const context=await browser.newContext({viewport:{width:1440,height:1000},deviceScaleFactor:1,reducedMotion:'reduce'});
const page=await context.newPage();
async function ready(url){
  await page.goto(url,{waitUntil:'networkidle'});
  await page.evaluate(()=>document.querySelectorAll('img').forEach(i=>i.loading='eager'));
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))));
}
function webp(source,dest){execFileSync('python3',['-c','from PIL import Image;import sys;Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2],quality=87,method=6)',source,dest]);}
if(process.argv.includes('--before')){
  await ready('https://travel-memories-green.vercel.app/');
  await page.screenshot({path:root+'exports/before-desktop.png'});
  webp(root+'exports/before-desktop.png',root+'assets/before-desktop.webp');
  await page.setViewportSize({width:390,height:844});
  await ready('https://travel-memories-green.vercel.app/');
  await page.screenshot({path:root+'exports/before-mobile.png'});
  webp(root+'exports/before-mobile.png',root+'assets/before-mobile.webp');
}else if(process.argv.includes('--draft')){
  await ready(base+'?time=day');
  await page.screenshot({path:root+'exports/draft-day.png'});
}else{
  // First create the after stills, then re-render the full study with comparisons loaded.
  for(const time of ['day','night']){
    await ready(base+'?time='+time);
    await page.screenshot({path:root+`exports/v4-${time}-desktop.png`});
    webp(root+`exports/v4-${time}-desktop.png`,root+`assets/after-${time}.webp`);
  }
  for(const time of ['day','night']){
    await page.setViewportSize({width:1440,height:1000});
    await ready(base+'?time='+time);
    await page.locator('.world').screenshot({path:root+`exports/v4-${time}-desktop-hero.png`});
    await page.locator('.feature').screenshot({path:root+`exports/v4-${time}-feature.png`});
    await page.locator('.atlas').screenshot({path:root+`exports/v4-${time}-desktop-atlas.png`});
    await page.locator('.comparison').screenshot({path:root+`exports/v4-${time}-comparison.png`});
    await page.screenshot({path:root+`exports/v4-${time}-full-desktop.png`,fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await ready(base+'?time='+time);
    await page.locator('.world').screenshot({path:root+`exports/v4-${time}-mobile-hero.png`});
    await page.locator('.feature').screenshot({path:root+`exports/v4-${time}-mobile-feature.png`});
    await page.locator('.atlas').screenshot({path:root+`exports/v4-${time}-mobile-atlas.png`});
    await page.screenshot({path:root+`exports/v4-${time}-mobile.png`,fullPage:true});
  }
  console.log('Desktop/mobile day/night design frames exported.');
}
await context.close();await browser.close();
