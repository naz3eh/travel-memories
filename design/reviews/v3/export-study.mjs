// Export real browser-rendered design assets; not a UI-test runner.
// Run after npm run build and starting the local V3 review server.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
const root=new URL('.',import.meta.url).pathname;
const base=process.env.REVIEW_URL||'http://localhost:4320/';
const browser=await chromium.connectOverCDP(process.env.CDP_URL||'http://localhost:29229');
const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:2});
const page=await context.newPage();
async function load(route){await page.goto(base+'#'+route,{waitUntil:'networkidle'});await page.evaluate(()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');});await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))));}
await load('share');
for(const [format,name] of [['wide','x-wide'],['square','x-square'],['story','story']]){
  await page.locator('[data-format="'+format+'"]').click();
  await page.evaluate(()=>{document.querySelectorAll('.share-card img').forEach(i=>i.loading='eager');});
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('.share-card img')].map(i=>i.decode().catch(()=>{}))));
  await page.locator('.share-card').screenshot({path:root+'exports/card-'+name+'-raw.png'});
}
for(const route of ['landing','fonts','classes','exploration','share','compare','leaderboard','grid']){
  await load(route);await page.screenshot({path:root+'exports/v3-'+route+'-desktop.png',fullPage:true,scale:'css'});
}
await load('landing');await page.screenshot({path:root+'exports/v3-hero.png',scale:'css'});
await load('globe');await page.locator('.earth[data-mode="webgl"],.earth[data-mode="static"]').waitFor();
await page.locator('.earth-composition').screenshot({path:root+'exports/v3-globe.png',scale:'css'});
await page.setViewportSize({width:390,height:844});
for(const route of ['landing','passport','share','compare','leaderboard','fonts','grid']){
  await load(route);await page.screenshot({path:root+'exports/v3-'+route+'-mobile.png',fullPage:true,scale:'css'});
}
await context.close();await browser.close();
console.log('V3 screenshots and high-DPI card masters exported. Resize raw card PNGs to the documented dimensions.');
