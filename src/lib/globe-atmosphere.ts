import * as THREE from "three";

/** Original optical-depth approximation: a tight lit rim inside a wide,
 * exponentially fading shell. No post-processing, textures or extra RAF. */
export function createGlobeAtmosphere(color: string, night: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(color) },
      strength: { value: night ? .76 : .44 },
      // Daylight keeps the wide haze only: the tight limb band reads as an outline.
      rimWeight: { value: night ? 1 : 0 },
    },
    vertexShader: `
      varying vec3 viewPosition;
      varying vec3 centerPosition;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        viewPosition = p.xyz;
        centerPosition = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 glowColor;
      uniform float strength;
      uniform float rimWeight;
      varying vec3 viewPosition;
      varying vec3 centerPosition;
      void main() {
        vec3 ray = normalize(viewPosition);
        float impact = length(cross(ray, centerPosition));
        float altitude = max(0.0, impact - 1.0);
        // Two densities: thin luminous air at the limb, diffuse outer haze.
        float rim = exp(-altitude * 80.0) * 0.6 * rimWeight;
        float haze = exp(-altitude * 21.0) * 0.4;
        float edgeFade = 1.0 - smoothstep(0.09, 0.17, altitude);
        vec3 towardSun = normalize(vec3(-0.6, 0.7, 0.5));
        vec3 outward = normalize(viewPosition - centerPosition);
        float daylight = 0.62 + 0.38 * max(0.0, dot(outward, towardSun));
        gl_FragColor = vec4(glowColor, (rim + haze) * edgeFade * daylight * strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

/** Gentle light on the earth's facing limb, night only: it outlines the sphere. */
export function createGlobeRim(color: string, night: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { rimColor: { value: new THREE.Color(color) }, strength: { value: night ? .35 : 0 } },
    vertexShader: `varying vec3 n; varying vec3 v;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.0);n=normalize(normalMatrix*normal);v=-p.xyz;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 n; varying vec3 v; uniform vec3 rimColor; uniform float strength;
      void main(){float facing=max(0.0,dot(normalize(n),normalize(v)));float rim=pow(1.0-facing,4.0);
        gl_FragColor=vec4(rimColor,rim*strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}
