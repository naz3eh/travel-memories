// Original material study, using the project's existing Natural Earth source.
// Deliberately emits a static globe; three.js integration is behind the design gate.
import {geoOrthographic, geoPath, geoGraticule10, geoInterpolate, geoDistance} from 'd3-geo';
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
  const ocean=night?'#6f9797':'#8baaa2', ground=night?'#cfbb8b':'#e6ca91';
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="680" height="680" viewBox="0 0 680 680" role="img" aria-label="Painted Natural Earth atlas, routes anchored to destination dots">
  <defs><clipPath id="sphere"><circle cx="340" cy="327" r="277"/></clipPath><radialGradient id="light" cx="30%" cy="24%" r="80%"><stop stop-color="#fff3ce" stop-opacity=".40"/><stop offset=".48" stop-color="#fff3ce" stop-opacity="0"/><stop offset=".86" stop-color="#172c31" stop-opacity=".12"/><stop offset="1" stop-color="#172c31" stop-opacity=".50"/></radialGradient><radialGradient id="rim" cx="43%" cy="40%" r="60%"><stop offset=".81" stop-color="#f8e7ba" stop-opacity="0"/><stop offset=".97" stop-color="#fff5d9" stop-opacity=".27"/><stop offset="1" stop-color="#fff5d9" stop-opacity=".64"/></radialGradient><filter id="coast"><feDropShadow dx=".7" dy="1.3" stdDeviation="1.1" flood-color="#354a3e" flood-opacity=".3"/></filter><pattern id="grain" width="380" height="380" patternUnits="userSpaceOnUse"><image href="data:image/webp;base64,${grain}" width="380" height="380"/></pattern></defs>
  <ellipse cx="344" cy="628" rx="168" ry="12" fill="#403b3d" opacity=".045"/>
  <g clip-path="url(#sphere)"><circle cx="340" cy="327" r="277" fill="${ocean}"/><path d="${path(geoGraticule10())}" fill="none" stroke="#e8dfba" stroke-width=".65" opacity=".22"/><path d="${path(land)}" fill="${ground}" stroke="#c7af7c" stroke-width=".6" stroke-linejoin="round" filter="url(#coast)"/><circle cx="340" cy="327" r="277" fill="url(#grain)" style="mix-blend-mode:multiply" opacity=".63"/><circle cx="340" cy="327" r="277" fill="url(#light)"/><circle cx="340" cy="327" r="277" fill="url(#rim)"/>
  ${routes.map(d=>`<path d="${d}" fill="none" stroke="${night?'#ffd8b6':'#9d4935'}" stroke-width="1.8" stroke-dasharray=".5 6" stroke-linecap="round" opacity=".95"/>`).join('')}
  ${Object.entries(places).map(([label,coord])=>{const [x,y]=projection(coord);return `<circle cx="${x}" cy="${y}" r="5.2" fill="#faf0d5"/><circle cx="${x}" cy="${y}" r="3.0" fill="#af4934"/>`;}).join('')}
  </g><circle cx="340" cy="327" r="276.5" fill="none" stroke="#fff3d4" stroke-width="1.5" opacity=".35"/>
  </svg>`;
  fs.writeFileSync(new URL(`assets/globe-${time}.svg`,root),svg);
}
fs.writeFileSync(new URL('assets/routes.json',root),JSON.stringify(routeMetadata,null,2)+'\n');
console.log('Day/night painted atlas SVGs generated from existing public-domain map data.');
