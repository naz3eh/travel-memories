// Regression checks against the actual pinned browser library, without a DOM.
// Geometry/RAF collaborators are stubbed, not the corner gate or frame loop.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../design/reviews/v3/vendor/page-flip.js',import.meta.url),'utf8');
const controllerName=source.match(/this\.flipController=new (\w+)\(this\.render,this\)/)?.[1];
assert.ok(controllerName,'Pinned PageFlip controller must exist');
const controllerStart=source.indexOf(`class ${controllerName}{`);
const renderStart=source.indexOf('class ',controllerStart+6);
const renderName=source.slice(renderStart).match(/^class (\w+)/)?.[1];
function libraryClass(name,globals={}){
  const start=source.indexOf(`class ${name}{`);
  assert.ok(start>=0,`Pinned class ${name} must exist`);
  const end=source.indexOf('class ',start+6);
  return vm.runInNewContext('('+source.slice(start,end)+')',globals);
}

const Controller=libraryClass(controllerName);
for(const [mode,left,width,height] of [['portrait',-175,350,487],['landscape',0,410,570],['landscape',40,410,570]]){
  const rect={left,top:0,width:width*2,height,pageWidth:width};
  const render={getRect:()=>rect,convertToBook:p=>({x:p.x-left,y:p.y}),getOrientation:()=>mode};
  const controller=new Controller(render,{getSettings:()=>({disableFlipByClick:true})});
  let starts=0;
  controller.start=()=>{starts++;return false;}; // Stop before unrelated curl math.
  for(const method of ['flipPrev','flipNext'])for(const corner of ['top','bottom']){
    const before=starts;
    controller[method](corner);
    assert.equal(starts,before+1,`${mode}, left=${left}: ${method}/${corner} must reach the turn calculator`);
  }
}

const frames=new Map();let frameId=0,draws=0;
const Render=libraryClass(renderName,{
  window:{navigator:{userAgent:'Node regression test'}},
  requestAnimationFrame:cb=>{frames.set(++frameId,cb);return frameId;},
  cancelAnimationFrame:id=>frames.delete(id)
});
const renderer=new Render({},{});
renderer.update=()=>{};
renderer.drawFrame=()=>draws++;
renderer.start();
assert.equal(frames.size,1);
const [id,tick]=frames.entries().next().value;
frames.delete(id);tick(100);
assert.equal(draws,1);
assert.equal(frames.size,1);
const staleTick=frames.values().next().value;
renderer.stop();
assert.equal(frames.size,0,'Stopping must cancel the pending browser frame');
staleTick(200);
assert.equal(draws,1,'A late callback must neither draw nor restart the loop');
assert.equal(frames.size,0);
console.log('Passport: portrait/landscape turn initiation and render-loop cancellation pass.');
