import fs from 'node:fs';
fs.mkdirSync('vendor',{recursive:true});
for(const f of ['three.module.js','three.core.js'])fs.copyFileSync('node_modules/three/build/'+f,'vendor/'+f);
fs.copyFileSync('node_modules/page-flip/dist/js/page-flip.browser.js','vendor/page-flip.js');
fs.mkdirSync('assets/licenses',{recursive:true});
fs.copyFileSync('node_modules/three/LICENSE','assets/licenses/three-MIT.txt');
fs.copyFileSync('node_modules/page-flip/LICENSE','assets/licenses/page-flip-MIT.txt');
console.log('V3 design review dependencies built. No production app.');
