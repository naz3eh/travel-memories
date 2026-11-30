import fs from 'node:fs';
fs.mkdirSync('vendor',{recursive:true});
for(const f of ['three.module.js','three.core.js'])fs.copyFileSync('node_modules/three/build/'+f,'vendor/'+f);
// StPageFlip 2.0.7 destroy() removes the DOM but does not cancel its RAF loop.
// Keep this narrowly version-pinned patch reproducible; fail if upstream changes.
let pageFlip=fs.readFileSync('node_modules/page-flip/dist/js/page-flip.browser.js','utf8');
function patch(from,to){
  if(pageFlip.split(from).length!==2)throw new Error('StPageFlip compatibility patch no longer matches pinned source');
  pageFlip=pageFlip.replace(from,to);
}
patch('start(){this.update();const t=e=>{this.render(e),requestAnimationFrame(t)};requestAnimationFrame(t)}',
  'start(){this.update();this.loopActive=true;const t=e=>{if(!this.loopActive)return;this.render(e);this.loopFrame=requestAnimationFrame(t)};this.loopFrame=requestAnimationFrame(t)}stop(){this.loopActive=false;cancelAnimationFrame(this.loopFrame);this.animation=null}');
patch('destroy(){this.ui.destroy(),this.block.remove()}',
  'destroy(){this.render.stop(),this.ui.destroy(),this.block.remove()}');
// Resize listeners also need removal when mouse/touch handling is disabled.
patch('destroy(){this.app.getSettings().useMouseEvents&&this.removeHandlers(),this.distElement.remove(),this.wrapper.remove()}',
  'destroy(){this.removeHandlers(),this.distElement.remove(),this.wrapper.remove()}');
// With click-to-flip restricted to corners, the upstream x=10 target misses
// the virtual left page in portrait mode. Anchor the target to the book bounds.
patch('flipPrev(t){this.flip({x:10,y:',
  'flipPrev(t){this.flip({x:this.render.getRect().left+10,y:');
fs.writeFileSync('vendor/page-flip.js',pageFlip);
fs.mkdirSync('assets/licenses',{recursive:true});
fs.copyFileSync('node_modules/three/LICENSE','assets/licenses/three-MIT.txt');
fs.copyFileSync('node_modules/page-flip/LICENSE','assets/licenses/page-flip-MIT.txt');
console.log('V3 design review dependencies built. No production app.');
