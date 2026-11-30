import fs from 'node:fs';
import {geoOrthographic,geoPath,geoGraticule10} from 'd3-geo';
import {feature} from 'topojson-client';
const world=JSON.parse(fs.readFileSync('assets/world.json')),countries=feature(world,world.objects.countries).features;
const common=new Set([356,826,250,276,724,380,620,764,704,360,702,458,840,124,484,784,300,792]);
const sam=new Set([76,392,524,32,152,710,404,144]),maya=new Set([352,604,504,578,752,246,208,616,203,191,818,36,554]);
const projection=geoOrthographic().translate([250,250]).scale(233).rotate([-20,-12]),path=geoPath(projection);
fs.writeFileSync('assets/v2/compare-globe.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500"><circle cx="250" cy="250" r="234" fill="#EAF1F5"/><path d="${path(geoGraticule10())}" fill="none" stroke="#BACEDC" stroke-width=".45"/>${countries.map(c=>`<path d="${path(c)||''}" fill="${common.has(+c.id)?'#202D48':sam.has(+c.id)?'#83A7C1':maya.has(+c.id)?'#CD624D':'#DBE5EB'}" stroke="#FFFFFF" stroke-width=".45"/>`).join('')}</svg>`);
console.log('Compare globe: 18 common, 8 only Sam, 13 only Maya.');
