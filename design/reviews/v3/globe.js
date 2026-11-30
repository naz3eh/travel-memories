// Original globe geometry, lighting and routes. NASA Blue Marble Next Generation texture.
export async function mountGlobe(host) {
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const lowEnd=navigator.connection?.saveData || navigator.deviceMemory<=2 || navigator.hardwareConcurrency<=2;
  const button=host.parentElement.querySelector('[data-globe-toggle]');
  if(media.matches || lowEnd || new URLSearchParams(location.search).has('static')) {
    host.dataset.mode='static';if(button){button.textContent='Still view';button.disabled=true;}return ()=>{};
  }
  let active=true,visible=false,paused=false,frame=0,last=0,renderer;
  const T=await import('./vendor/three.module.js');
  if(!host.isConnected)return ()=>{};
  try {renderer=new T.WebGLRenderer({alpha:true,antialias:innerWidth>700,powerPreference:'low-power'});} catch {host.dataset.mode='static';return ()=>{};}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,100);camera.position.z=3.65;
  const globe=new T.Group();globe.rotation.set(.08,-.8,.13);scene.add(globe);
  const path=innerWidth<700?'assets/earth/nasa-blue-marble-1024.webp':'assets/earth/nasa-blue-marble-2048.jpg';
  let map;try{map=await new T.TextureLoader().loadAsync(path);}catch{renderer.dispose();host.dataset.mode='static';return ()=>{};}
  if(!host.isConnected){map.dispose();renderer.dispose();return ()=>{};}
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  globe.add(new T.Mesh(new T.SphereGeometry(1,64,40),new T.MeshPhongMaterial({map,shininess:7,specular:0x315572})));
  scene.add(new T.AmbientLight(0xadc8e5,2.1));const sun=new T.DirectionalLight(0xfff2df,2.6);sun.position.set(-3,3,5);scene.add(sun);
  const atmosphere=new T.ShaderMaterial({
    vertexShader:'varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.0);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying vec3 n; varying vec3 v; void main(){float a=pow(1.0-max(0.0,dot(normalize(n),normalize(v))),3.3);gl_FragColor=vec4(0.77,0.85,0.90,a*0.18);}',
    transparent:true,blending:T.NormalBlending,depthWrite:false
  });
  globe.add(new T.Mesh(new T.SphereGeometry(1.025,48,32),atmosphere));
  const point=(lat,lon)=>{const a=lat*Math.PI/180,b=lon*Math.PI/180;return new T.Vector3(Math.cos(a)*Math.cos(b),Math.sin(a),-Math.cos(a)*Math.sin(b));};
  const places=[[19.08,72.88],[35.68,139.69],[51.51,-.12],[40.71,-74],[1.35,103.82],[-22.91,-43.17],[48.85,2.35],[-1.29,36.82]];
  const routes=[[0,1],[0,2],[2,3],[0,4],[3,5],[2,6],[0,7]];
  const routeMeshes=[],markers=[];
  for(const [i,j] of routes){const a=point(...places[i]),b=point(...places[j]),height=Math.min(.1,a.angleTo(b)*.08);const pts=[];for(let s=0;s<=48;s++){const t=s/48;pts.push(a.clone().lerp(b,t).normalize().multiplyScalar(1.006+height*Math.sin(Math.PI*t)));}
    const curve=new T.CatmullRomCurve3(pts);const geom=new T.TubeGeometry(curve,48,.0026,4,false);
    const line=new T.Mesh(geom,new T.MeshBasicMaterial({color:0xe9b298,transparent:true,opacity:.95}));
    const glow=new T.Mesh(new T.TubeGeometry(curve,48,.007,4,false),new T.MeshBasicMaterial({color:0xe8b7a5,transparent:true,opacity:.09,depthWrite:false}));
    globe.add(line,glow);routeMeshes.push({a,b,line,glow});
  }
  for(const coords of places){const normal=point(...coords),dot=new T.Mesh(new T.SphereGeometry(.012,10,6),new T.MeshBasicMaterial({color:0xffe4c9}));dot.position.copy(normal).multiplyScalar(1.006);globe.add(dot);markers.push({normal,dot});}
  host.append(renderer.domElement);host.dataset.mode='webgl';
  const localCamera=new T.Vector3();
  const draw=()=>{
    globe.worldToLocal(localCamera.copy(camera.position));
    // On a unit sphere, p · camera > 1 means the surface point faces this
    // perspective camera. Fade the whole route before either root disappears,
    // rather than leaving an elevated fragment floating beyond the limb.
    for(const {a,b,line,glow} of routeMeshes){const alpha=T.MathUtils.smoothstep(Math.min(a.dot(localCamera),b.dot(localCamera))-1,.03,.55);line.visible=glow.visible=alpha>0;line.material.opacity=.95*alpha;glow.material.opacity=.09*alpha;}
    for(const {normal,dot} of markers)dot.visible=normal.dot(localCamera)>1;
    renderer.render(scene,camera);
  };
  const resize=()=>{const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();draw();};
  const ro=new ResizeObserver(resize);ro.observe(host);resize();
  const tick=time=>{if(!active)return;frame=requestAnimationFrame(tick);if(!visible||document.hidden||paused||media.matches||time-last<33)return;const dt=Math.min(time-last,70);last=time;globe.rotation.y+=dt*.000035;draw();};frame=requestAnimationFrame(tick);
  const io=new IntersectionObserver(e=>{visible=e[0].isIntersecting;last=performance.now();});io.observe(host);
  const setPaused=()=>{paused=!paused;if(button){button.textContent=paused?'Resume globe':'Pause globe';button.setAttribute('aria-pressed',String(paused));}};
  button?.addEventListener('click',setPaused);
  const motion=()=>{host.dataset.mode=media.matches?'static':'webgl';if(button){button.disabled=media.matches;button.textContent=media.matches?'Still view':'Pause globe';}};media.addEventListener('change',motion);
  return ()=>{active=false;cancelAnimationFrame(frame);io.disconnect();ro.disconnect();button?.removeEventListener('click',setPaused);media.removeEventListener('change',motion);scene.traverse(n=>{n.geometry?.dispose();if(n.material){for(const m of Array.isArray(n.material)?n.material:[n.material])m.dispose();}});map.dispose();renderer.dispose();renderer.domElement.remove();};
}
