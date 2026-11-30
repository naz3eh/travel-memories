// Export real browser-rendered design assets; not a UI-test runner.
// Run after npm run build and starting the local V3 review server.
import {chromium} from 'playwright-core';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const root=new URL('.',import.meta.url).pathname;
const base=process.env.REVIEW_URL||'http://localhost:4320/';
const browser=await chromium.connectOverCDP(process.env.CDP_URL||'http://localhost:29229');
const context=await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:2});
// Preserve the drawing buffer only in this isolated asset-rendering context.
// Production/default preview retains the low-memory WebGL configuration.
await context.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,options){return get.call(this,type,/^webgl/.test(type)?{...options,preserveDrawingBuffer:true}:options);};});
const page=await context.newPage();
async function load(route){await page.goto(base+'#'+route,{waitUntil:'networkidle'});await page.evaluate(()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');});await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>{}))));}
// Render the fallback from the current scene before exporting full-page studies.
// This is asset production, not physical-device/performance verification.
await load('globe');
await page.locator('.earth[data-mode="webgl"]').waitFor();
await page.locator('[data-globe-toggle]').click();
const png=await page.locator('.earth canvas').evaluate(c=>c.toDataURL('image/png'));
fs.writeFileSync(root+'exports/globe-still-raw.png',Buffer.from(png.split(',')[1],'base64'));
execFileSync('python3',['-c',"from PIL import Image; import sys; Image.open(sys.argv[1]).resize((900,900),Image.Resampling.LANCZOS).save(sys.argv[2],quality=94,method=6)",root+'exports/globe-still-raw.png',root+'assets/earth/earth-static.webp']);
if(process.argv.includes('--globe-only')){await context.close();await browser.close();console.log('Current transparent globe still exported.');process.exit(0);}
await load('share');
await page.evaluate(()=>document.body.classList.add('card-export'));
for(const [format,name] of [['wide','x-wide'],['square','x-square'],['story','story']]){
  await page.locator('[data-format="'+format+'"]').click();
  await page.evaluate(()=>{document.querySelectorAll('.share-card img').forEach(i=>i.loading='eager');});
  await page.evaluate(()=>Promise.all([...document.querySelectorAll('.share-card img')].map(i=>i.decode().catch(()=>{}))));
  await page.locator('.share-card').screenshot({path:root+'exports/card-'+name+'-raw.png'});
  const [w,h]=({wide:[1600,900],square:[1600,1600],story:[1080,1920]})[format];
  execFileSync('python3',['-c',"from PIL import Image; import sys; im=Image.open(sys.argv[1]); w,h=map(int,sys.argv[3:]); assert abs(im.width/im.height-w/h)<0.02,(im.size,(w,h)); im.resize((w,h),Image.Resampling.LANCZOS).save(sys.argv[2])",root+'exports/card-'+name+'-raw.png',root+'exports/travel-memories-'+name+'.png',String(w),String(h)]);
}
await page.evaluate(()=>document.body.classList.remove('card-export'));
for(const route of ['landing','passport','fonts','headers','classes','exploration','share','compare','leaderboard','grid']){
  await load(route);await page.screenshot({path:root+'exports/v3-'+route+'-desktop.png',fullPage:true,scale:'css'});
}
await load('landing');await page.screenshot({path:root+'exports/v3-hero.png',scale:'css'});
await load('globe');await page.locator('.earth[data-mode="webgl"],.earth[data-mode="static"]').waitFor();
await page.locator('.earth-composition').screenshot({path:root+'exports/v3-globe.png',scale:'css'});
await page.setViewportSize({width:390,height:844});
for(const route of ['landing','passport','share','compare','leaderboard','fonts','grid']){
  await load(route);await page.screenshot({path:root+'exports/v3-'+route+'-mobile.png',fullPage:true,scale:'css'});
}
await page.setViewportSize({width:1440,height:1000});
await load('headers');
for(const [id,name] of [['journal','a-journal'],['ticket','b-ticket'],['modern','c-modern']])await page.locator('.header-option .site-header[data-header="'+id+'"]').screenshot({path:root+'exports/header-'+name+'.png',scale:'css'});
await load('landing');
await page.screenshot({path:root+'exports/final-header-desktop.png',fullPage:false,scale:'css'});
await page.setViewportSize({width:390,height:844});
await load('landing');
await page.screenshot({path:root+'exports/final-header-mobile.png',fullPage:false,scale:'css'});
await page.getByRole('button',{name:'Open navigation'}).click();
await page.screenshot({path:root+'exports/final-header-mobile-menu.png',fullPage:false,scale:'css'});
const fontSession=await context.newCDPSession(page);
await fontSession.send('DOM.enable');await fontSession.send('CSS.enable');
const {root:documentRoot}=await fontSession.send('DOM.getDocument');
const {nodeId}=await fontSession.send('DOM.querySelector',{nodeId:documentRoot.nodeId,selector:'.site-header .brand'});
const {fonts:renderedFonts}=await fontSession.send('CSS.getPlatformFontsForNode',{nodeId});
console.log('Rendered wordmark:',JSON.stringify({customFraunces:renderedFonts.some(f=>f.isCustomFont&&f.familyName.includes('Fraunces')&&f.glyphCount>0),...await page.locator('.site-header .brand').evaluate(e=>{const s=getComputedStyle(e);return {weight:s.fontWeight,variation:s.fontVariationSettings,size:s.fontSize};})}));
await context.close();await browser.close();
console.log('V3 still, screenshots and exact-aspect high-DPI share cards exported.');
