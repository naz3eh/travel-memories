// Original material study, using the project's existing Natural Earth source.
// Deliberately emits a static globe; three.js integration is behind the design gate.
import {geoOrthographic, geoEquirectangular, geoPath, geoGraticule10, geoInterpolate, geoDistance} from 'd3-geo';
import {feature} from 'topojson-client';
import fs from 'node:fs';
const root = new URL('.', import.meta.url);
const world = JSON.parse(fs.readFileSync(new URL('../v2/assets/world.json', root)));
const land = feature(world, world.objects.land || world.objects.countries);
const projection = geoOrthographic().rotate([-44,-21,0]).scale(277).translate([340,327]).clipAngle(90);
const path = geoPath(projection);
const places = {LIS:[-9.14,38.72], RAK:[-7.98,31.63], IST:[28.98,41.01], BOM:[72.88,19.08]};
const links = [['LIS','RAK'],['RAK','IST'],['IST','BOM']];
const center = [44,21];
const routeMetadata = [];
function route(a,b) {
  const interpolate = geoInterpolate(places[a], places[b]);
  const coords = Array.from({length:65}, (_, i) => {
    const t=i/64, point=interpolate(t);
    if(geoDistance(point,center)>=Math.PI/2) throw new Error('Route behind globe');
    const p=projection(point), lift=Math.sin(t*Math.PI)*.035;
    return [p[0]+(p[0]-340)*lift,p[1]+(p[1]-327)*lift];
  });
  routeMetadata.push({from:a,to:b,start:coords[0],end:coords.at(-1),expectedStart:projection(places[a]),expectedEnd:projection(places[b])});
  return 'M'+coords.map(p=>p.map(n=>n.toFixed(2)).join(',')).join('L');
}
const routes=links.map(([a,b])=>route(a,b));
const grain=fs.readFileSync(new URL('assets/crinkle.webp',root)).toString('base64');
for(const time of ['day','night']) {
  const night=time==='night';
  const ocean=night?['#7999a4','#4d697a','#273b51']:['#adc3ba','#8caaa4','#688a8a'];
  const ground=night?['#bec4b8','#909e9d','#677d88']:['#e8d5b2','#d4bc90','#b9a06f'];
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="680" height="680" viewBox="0 0 680 680" role="img" aria-label="Painted Natural Earth atlas, routes anchored to destination dots">
  <defs>
  <clipPath id="sphere"><circle cx="340" cy="327" r="277"/></clipPath>
  <radialGradient id="ocean" cx="27%" cy="19%" r="90%">${ocean.map((c,i)=>`<stop offset="${i/2}" stop-color="${c}"/>`).join('')}</radialGradient>
  <linearGradient id="pigment" x2=".85" y2="1">${ground.map((c,i)=>`<stop offset="${i/2}" stop-color="${c}"/>`).join('')}</linearGradient>
  <radialGradient id="light" cx="23%" cy="19%" r="87%"><stop stop-color="${night?'#cce8f3':'#fff7df'}" stop-opacity="${night?'.23':'.29'}"/><stop offset=".43" stop-color="#fff3ce" stop-opacity="0"/><stop offset=".75" stop-color="#152b42" stop-opacity=".09"/><stop offset="1" stop-color="#0c2036" stop-opacity="${night?'.65':'.43'}"/></radialGradient>
  <radialGradient id="rim" cx="65%" cy="68%" r="82%"><stop offset=".75" stop-color="#c3e4f2" stop-opacity="0"/><stop offset=".96" stop-color="${night?'#d8eff9':'#fff4d9'}" stop-opacity="${night?'.58':'.15'}"/><stop offset="1" stop-color="#effaff" stop-opacity=".85"/></radialGradient>
  <filter id="coast" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="41" result="fibres"/><feDiffuseLighting in="fibres" surfaceScale="2.8" diffuseConstant="1" lighting-color="#fff7e3" result="emboss"><feDistantLight azimuth="225" elevation="42"/></feDiffuseLighting><feComposite in="emboss" in2="SourceGraphic" operator="arithmetic" k1=".38" k2="0" k3=".77" k4="0"/><feDropShadow dx=".6" dy="1.4" stdDeviation=".7" flood-color="#34443b" flood-opacity=".35"/></filter>
  <filter id="pin-glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3"/></filter>
  <pattern id="grain" width="510" height="510" patternUnits="userSpaceOnUse"><image href="data:image/webp;base64,${grain}" width="510" height="510"/></pattern></defs>
  <ellipse cx="344" cy="628" rx="168" ry="12" fill="#403b3d" opacity=".045"/>
  <g clip-path="url(#sphere)"><circle cx="340" cy="327" r="277" fill="url(#ocean)"/><path d="${path(geoGraticule10())}" fill="none" stroke="#e8dfba" stroke-width=".55" opacity=".14"/><path d="${path(land)}" fill="url(#pigment)" stroke="${ground[2]}" stroke-width=".6" stroke-linejoin="round" filter="url(#coast)"/><circle cx="340" cy="327" r="277" fill="url(#grain)" style="mix-blend-mode:soft-light" opacity=".48"/><circle cx="340" cy="327" r="277" fill="url(#light)"/><circle cx="340" cy="327" r="277" fill="url(#rim)"/>
  <g id="atlas-routes">${routes.map(d=>`<path d="${d}" fill="none" stroke="${night?'#ffd8b6':'#9d4935'}" stroke-width="1.8" stroke-dasharray=".5 6" stroke-linecap="round" opacity=".95"/>`).join('')}
  ${Object.values(places).map(coord=>{const [x,y]=projection(coord);return `${night?`<circle cx="${x}" cy="${y}" r="8" fill="#ffd8ac" opacity=".65" filter="url(#pin-glow)"/>`:''}<circle cx="${x}" cy="${y}" r="5.2" fill="${night?'#fbe6be':'#faf0d5'}"/><circle cx="${x}" cy="${y}" r="3.0" fill="${night?'#f6bd8c':'#a6543c'}"/>`;}).join('')}
  </g></g><circle cx="340" cy="327" r="276.5" fill="none" stroke="#fff3d4" stroke-width="1.5" opacity=".35"/>
  </svg>`;
  fs.writeFileSync(new URL(`assets/globe-${time}.svg`,root),svg);

  // Three complete torn silhouettes, with enough viewBox/filter margin that
  // shadows and feathered tips cannot end in a clipped rectangular edge.
  function tornLayer(layer) {
    const points=Array.from({length:180},(_,i)=>{
      const a=i/180*Math.PI*2;
      const tear=Math.sin(i*17.13+layer*5)*2.8+Math.sin(i*5.71)*1.8;
      return [410+Math.cos(a)*(370+tear),120+layer*14+Math.sin(a)*(35+6*Math.sin(a*5+layer)+tear)];
    });
    return 'M'+points.map(p=>p.map(v=>v.toFixed(1)).join(',')).join('L')+'Z';
  }
  const tones=night?['#616b85','#7e879d','#a4adc0']:['#dec9b5','#f0dfcb','#fff3e2'];
  fs.writeFileSync(new URL(`assets/cloud-${time}.svg`,root),`<svg xmlns="http://www.w3.org/2000/svg" width="820" height="260" viewBox="0 0 820 260"><defs><filter id="shadow" x="-10%" y="-70%" width="120%" height="250%"><feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="${night?'#0d1427':'#785a46'}" flood-opacity=".18"/></filter><filter id="fibre"><feTurbulence baseFrequency=".16" numOctaves="3" seed="17"/><feColorMatrix type="saturate" values="0"/><feComposite in2="SourceGraphic" operator="in"/><feBlend in2="SourceGraphic" mode="soft-light"/></filter></defs>${[2,1,0].map(layer=>`<path d="${tornLayer(layer)}" fill="${tones[2-layer]}" filter="url(#shadow)"/>`).join('')}<path d="${tornLayer(0)}" fill="${tones[2]}" opacity=".22" filter="url(#fibre)"/></svg>`);

  const flat=geoEquirectangular().center([33,28]).scale(300).translate([450,180]);
  const flatPath=geoPath(flat);
  // Offset Lisbon and Marrakesh independently. Opaque paper labels keep AA
  // contrast on both sea and land, without covering the destination dots.
  const atlasLabels=Object.entries(places).map(([label,coord])=>{
    const [x,y]=flat(coord);
    const [dx,dy]=label==='LIS'?[-78,-40]:label==='RAK'?[-78,16]:label==='IST'?[14,-64]:[14,-40];
    return `<circle cx="${x}" cy="${y}" r="5" fill="${night?'#f6c49e':'#9b533e'}" stroke="${night?'#22394d':'#fff5df'}" stroke-width="2"/><g transform="translate(${x+dx},${y+dy})"><rect width="62" height="30" rx="5" fill="${night?'#182b40':'#fff4de'}"/><text x="9" y="21" fill="${night?'#fff0d7':'#344254'}" font-family="monospace" font-size="18" letter-spacing="1.4">${label}</text></g>`;
  }).join('');
  fs.writeFileSync(new URL(`assets/atlas-${time}.svg`,root),`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="400" viewBox="0 0 900 400" role="img" aria-label="Journey from Lisbon to Marrakesh, Istanbul and Mumbai"><defs><clipPath id="sheet"><path d="M18 20 71 14 119 20 180 12 244 18 305 11 369 17 440 12 510 20 579 14 641 20 714 11 780 18 852 13 883 22 888 77 882 133 889 201 882 255 889 321 880 377 820 382 755 376 691 385 620 379 551 385 487 378 416 384 351 377 281 383 209 377 144 384 76 376 19 382 13 326 20 266 12 211 18 150 12 86Z"/></clipPath></defs><g clip-path="url(#sheet)"><rect width="900" height="400" fill="${night?'#22394d':'#dce4d9'}"/><path d="${flatPath(land)}" fill="${night?'#87999e':'#c5bda4'}" stroke="${night?'#a6b2b5':'#b4ab92'}" stroke-width=".6"/><image href="data:image/webp;base64,${grain}" width="900" height="900" style="mix-blend-mode:soft-light" opacity="${night?'.26':'.44'}"/>${links.map(([a,b])=>{const p=flat(places[a]),q=flat(places[b]);return `<path d="M${p}Q${(p[0]+q[0])/2},${Math.min(p[1],q[1])-45} ${q}" fill="none" stroke="${night?'#f6c49e':'#9b533e'}" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>`;}).join('')}${atlasLabels}</g></svg>`);
}
fs.writeFileSync(new URL('assets/routes.json',root),JSON.stringify(routeMetadata,null,2)+'\n');
console.log('Day/night painted atlas SVGs generated from existing public-domain map data.');
