"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import * as THREE from "three";
import { getCountryByCode } from "@/lib/countries";
import { findAirport } from "@/lib/airports";
import { prefersStaticGlobe } from "@/lib/globe-preferences";
import type { JourneyLeg, VisitedCountry } from "@/lib/types";

interface TravelGlobeProps {
  visitedCountries: VisitedCountry[];
  legs?: JourneyLeg[];
  height?: number;
  interactive?: boolean;
  onSelectCountry?: (code: string) => void;
}

const noLegs: JourneyLeg[] = [];
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]";

function latLonToUnitVec3(lat: number, lon: number): THREE.Vector3 {
  const a = (lat * Math.PI) / 180;
  const b = (lon * Math.PI) / 180;
  return new THREE.Vector3(
    Math.cos(a) * Math.cos(b),
    Math.sin(a),
    -Math.cos(a) * Math.sin(b),
  );
}

/**
 * Interactive Three.js 3D Globe matching the approved V3 visual language:
 * bright day-earth lighting on warm cream paper, soft Fresnel atmosphere,
 * generous unclipped framing, and front-hemisphere visibility culling so
 * dots and flight arcs never clip or float past the limb.
 */
export function TravelGlobe({
  visitedCountries,
  legs = noLegs,
  height = 420,
  interactive = true,
  onSelectCountry,
}: TravelGlobeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [staticPreferred, setStaticPreferred] = useState(true);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const guideId = useId();
  const pinned = visitedCountries.filter((country) => country.status !== "transit");
  const fallback = staticPreferred || webglUnavailable;

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: EventTarget & { saveData?: boolean };
    };
    const connection = device.connection;
    const updatePreference = () => setStaticPreferred(prefersStaticGlobe({
      reducedMotion: motion.matches,
      saveData: connection?.saveData,
      deviceMemory: device.deviceMemory,
      hardwareConcurrency: device.hardwareConcurrency,
    }));
    updatePreference();
    motion.addEventListener("change", updatePreference);
    connection?.addEventListener("change", updatePreference);
    return () => {
      motion.removeEventListener("change", updatePreference);
      connection?.removeEventListener("change", updatePreference);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (fallback || !container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
        failIfMajorPerformanceCaveat: true,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";

    container.appendChild(renderer.domElement);
    const onContextLost = () => setWebglUnavailable(true);
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const scene = new THREE.Scene();
    const initialW = container.clientWidth || 440;
    const initialH = container.clientHeight || height;
    const camera = new THREE.PerspectiveCamera(40, initialW / initialH, 0.1, 100);
    camera.position.set(0, 0, 3.65);

    // Bright V3 day-earth lighting
    scene.add(new THREE.AmbientLight(0xadc8e5, 2.15));
    const sun = new THREE.DirectionalLight(0xfff2df, 2.55);
    sun.position.set(-3, 3, 5);
    scene.add(sun);

    const globeGroup = new THREE.Group();
    globeGroup.rotation.set(0.14, -0.85, 0.1);
    scene.add(globeGroup);
    let needsRender = true;

    // Unit-radius earth sphere with NASA Blue Marble texture
    const sphereGeo = new THREE.SphereGeometry(1, 64, 44);
    const textureLoader = new THREE.TextureLoader();
    const texturePath =
      typeof window !== "undefined" && window.innerWidth < 700
        ? "/assets/earth/nasa-blue-marble-1024.webp"
        : "/assets/earth/nasa-blue-marble-2048.jpg";
    const earthTex = textureLoader.load(texturePath, () => {
      needsRender = true;
    });
    earthTex.colorSpace = THREE.SRGBColorSpace;
    earthTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const sphereMat = new THREE.MeshPhongMaterial({
      map: earthTex,
      shininess: 7,
      specular: new THREE.Color(0x315572),
    });
    globeGroup.add(new THREE.Mesh(sphereGeo, sphereMat));

    // Soft cream/sky Fresnel atmosphere rim (V3 spec)
    const atmosphereMat = new THREE.ShaderMaterial({
      vertexShader:
        "varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.0);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader:
        "varying vec3 n; varying vec3 v; void main(){float a=pow(1.0-max(0.0,dot(normalize(n),normalize(v))),3.2);gl_FragColor=vec4(0.84,0.89,0.92,a*0.24);}",
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    globeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.028, 48, 32), atmosphereMat));

    // Visited country pins (culled when rotating behind the horizon)
    const pinEntries: {
      mesh: THREE.Mesh;
      normal: THREE.Vector3;
      code: string;
      name: string;
    }[] = [];
    const pinGeo = new THREE.SphereGeometry(0.015, 12, 10);
    const pinMatVisited = new THREE.MeshBasicMaterial({ color: 0xffe4c9 });
    const pinMatTransit = new THREE.MeshBasicMaterial({ color: 0xf3c9ad });

    for (const vc of visitedCountries) {
      const info = getCountryByCode(vc.countryCode);
      if (!info) continue;
      const normal = latLonToUnitVec3(info.lat, info.lng);
      const pin = new THREE.Mesh(
        pinGeo,
        vc.status === "transit" ? pinMatTransit : pinMatVisited,
      );
      pin.position.copy(normal).multiplyScalar(1.008);
      globeGroup.add(pin);
      pinEntries.push({
        mesh: pin,
        normal,
        code: info.code,
        name: `${info.flag} ${info.name}`,
      });
    }

    // Great-circle flight arcs anchored to visible airport points (V3 tube + soft glow)
    const routeEntries: {
      a: THREE.Vector3;
      b: THREE.Vector3;
      line: THREE.Mesh;
      glow: THREE.Mesh;
      lineMat: THREE.MeshBasicMaterial;
      glowMat: THREE.MeshBasicMaterial;
    }[] = [];
    const uniqueRoutes = new Set<string>();
    const routeEndpoints = new Map<string, THREE.Vector3>();
    let arcCount = 0;

    for (const leg of legs) {
      if (arcCount >= 24 || leg.isHidden) continue;
      const orig = findAirport(leg.originCode);
      const dest = findAirport(leg.divertedToCode || leg.destinationCode);
      if (!orig || !dest) continue;
      const routeKey = [orig.iata, dest.iata].sort().join("-");
      if (uniqueRoutes.has(routeKey)) continue;
      uniqueRoutes.add(routeKey);
      arcCount += 1;

      const a = latLonToUnitVec3(orig.lat, orig.lng);
      const b = latLonToUnitVec3(dest.lat, dest.lng);
      routeEndpoints.set(orig.iata, a);
      routeEndpoints.set(dest.iata, b);

      const lift = Math.min(0.11, a.angleTo(b) * 0.085);
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 44; s += 1) {
        const t = s / 44;
        pts.push(
          a
            .clone()
            .lerp(b, t)
            .normalize()
            .multiplyScalar(1.007 + lift * Math.sin(Math.PI * t)),
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const lineMat = new THREE.MeshBasicMaterial({
        color: 0xe9b298,
        transparent: true,
        opacity: 0.92,
      });
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xe8b7a5,
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
      });
      const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 44, 0.0028, 4, false), lineMat);
      const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, 44, 0.0072, 4, false), glowMat);
      globeGroup.add(line, glow);
      routeEntries.push({ a, b, line, glow, lineMat, glowMat });
    }

    // Anchor dots at flight route endpoints so every visible arc starts and ends on a visible dot
    const airportDotGeo = new THREE.SphereGeometry(0.012, 10, 8);
    const airportDotMat = new THREE.MeshBasicMaterial({ color: 0xffe4c9 });
    const airportDots: { mesh: THREE.Mesh; normal: THREE.Vector3 }[] = [];
    for (const normal of routeEndpoints.values()) {
      const dot = new THREE.Mesh(airportDotGeo, airportDotMat);
      dot.position.copy(normal).multiplyScalar(1.008);
      globeGroup.add(dot);
      airportDots.push({ mesh: dot, normal });
    }

    let dragPointerId: number | null = null;
    let prevX = 0;
    let prevY = 0;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const localCamera = new THREE.Vector3();

    const updateVisibilityAndRender = () => {
      globeGroup.updateMatrixWorld();
      globeGroup.worldToLocal(localCamera.copy(camera.position));

      // Fade each route smoothly before either endpoint rotates past the visible limb
      for (const route of routeEntries) {
        const minDot = Math.min(route.a.dot(localCamera), route.b.dot(localCamera));
        const alpha = THREE.MathUtils.smoothstep(minDot - 1, 0.04, 0.55);
        route.line.visible = alpha > 0;
        route.glow.visible = alpha > 0;
        route.lineMat.opacity = 0.92 * alpha;
        route.glowMat.opacity = 0.1 * alpha;
      }

      for (const pin of pinEntries) {
        pin.mesh.visible = pin.normal.dot(localCamera) > 1.04;
      }
      for (const dot of airportDots) {
        dot.mesh.visible = dot.normal.dot(localCamera) > 1.03;
      }

      renderer.render(scene, camera);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive || !e.isPrimary || e.button !== 0 || dragPointerId !== null) return;
      renderer.domElement.setPointerCapture(e.pointerId);
      dragPointerId = e.pointerId;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragPointerId !== null && e.pointerId !== dragPointerId) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (dragPointerId !== null) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        globeGroup.rotation.y += dx * 0.0065;
        globeGroup.rotation.x = Math.max(-0.9, Math.min(0.9, globeGroup.rotation.x + dy * 0.005));
        prevX = e.clientX;
        prevY = e.clientY;
        needsRender = true;
        return;
      }

      raycaster.setFromCamera(pointer, camera);
      const visiblePins = pinEntries.filter((p) => p.mesh.visible).map((p) => p.mesh);
      const hits = raycaster.intersectObjects(visiblePins, false);
      if (hits.length > 0) {
        const hit = pinEntries.find((p) => p.mesh === hits[0].object);
        setHoveredName(hit ? hit.name : null);
        renderer.domElement.style.cursor = interactive ? "pointer" : "default";
      } else {
        setHoveredName(null);
        renderer.domElement.style.cursor = interactive ? "grab" : "default";
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dragPointerId !== null) {
        if (e.pointerId === dragPointerId) {
          dragPointerId = null;
          if (renderer.domElement.hasPointerCapture(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        }
        return;
      }
      if (!onSelectCountry) return;
      raycaster.setFromCamera(pointer, camera);
      const visiblePins = pinEntries.filter((p) => p.mesh.visible).map((p) => p.mesh);
      const hits = raycaster.intersectObjects(visiblePins, false);
      if (hits.length > 0) {
        const hit = pinEntries.find((p) => p.mesh === hits[0].object);
        if (hit) onSelectCountry(hit.code);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (!interactive || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      switch (event.key) {
        case "ArrowLeft": globeGroup.rotation.y -= 0.15; break;
        case "ArrowRight": globeGroup.rotation.y += 0.15; break;
        case "ArrowUp": globeGroup.rotation.x = Math.max(-0.9, globeGroup.rotation.x - 0.15); break;
        case "ArrowDown": globeGroup.rotation.x = Math.min(0.9, globeGroup.rotation.x + 0.15); break;
        default: return;
      }
      event.preventDefault();
      needsRender = true;
    };
    const onPointerCancel = (e: PointerEvent) => {
      if (e.pointerId === dragPointerId) dragPointerId = null;
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("keydown", onKeyDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerCancel);
    renderer.domElement.addEventListener("lostpointercapture", onPointerCancel);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || height;
      camera.aspect = w / h;
      // Keep the unit sphere comfortably inside narrow viewports without cropping
      camera.position.z = w < h ? Math.max(3.65, (h / w) * 2.55) : 3.65;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      updateVisibilityAndRender();
    };
    window.addEventListener("resize", onResize);
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);
    onResize();

    let inView = true;
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
    });
    visibilityObserver.observe(container);

    let lastFrame = 0;
    let lastDraw = -Infinity;
    const animate = (now: number) => {
      raf = window.requestAnimationFrame(animate);
      const elapsed = Math.min(now - lastFrame, 50);
      lastFrame = now;
      if (!inView || document.hidden) return;
      if (interactive && !pausedRef.current && dragPointerId === null) {
        globeGroup.rotation.y += 0.000084 * elapsed;
        needsRender = true;
      }
      if (!needsRender || now - lastDraw < 1000 / 30) return;
      lastDraw = now;
      needsRender = false;
      updateVisibilityAndRender();
    };
    let raf = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      container.removeEventListener("keydown", onKeyDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerCancel);
      renderer.domElement.removeEventListener("lostpointercapture", onPointerCancel);
      window.removeEventListener("resize", onResize);
      resizeObserver?.disconnect();
      visibilityObserver.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      earthTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [fallback, visitedCountries, legs, height, interactive, onSelectCountry]);

  return (
    <section aria-label="Travel globe">
      <div
        className="relative rounded-3xl border border-[var(--rule)] bg-[var(--paper-warm)]"
        style={{ height }}
      >
        {fallback ? (
          <div className="flex h-full items-center justify-center p-6">
            <img
              src="/assets/earth/earth-static.webp"
              alt="Static illustration of Earth"
              className="h-[82%] w-auto max-w-full rounded-full object-contain shadow-md"
            />
          </div>
        ) : (
          <div
            ref={containerRef}
            role={interactive ? "group" : undefined}
            aria-label={interactive ? "Rotate globe" : undefined}
            aria-describedby={interactive ? guideId : undefined}
            aria-hidden={interactive ? undefined : true}
            tabIndex={interactive ? 0 : undefined}
            className={`${focusRing} h-full w-full overflow-hidden rounded-3xl bg-[radial-gradient(circle_at_50%_45%,rgba(220,234,242,0.42),rgba(252,248,242,0.96)_68%)]`}
          />
        )}
        {!fallback && hoveredName ? (
          <div className="font-mono-code pointer-events-none absolute left-4 top-4 rounded-full bg-[var(--ink)] px-3 py-1.5 text-xs text-[var(--paper)] shadow-md">
            {hoveredName}
          </div>
        ) : null}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-end gap-2">
          <p id={guideId} className="font-mono-code rounded-full bg-[var(--paper)] px-3 py-1 text-xs text-[var(--ink)]">
            {fallback ? "Static globe" : interactive ? "Drag or focus the globe and use arrow keys" : "Globe"}
          </p>
          {!fallback && interactive ? (
            <button
              type="button"
              className={`${focusRing} font-mono-code pointer-events-auto rounded-full bg-[var(--paper)] px-3 py-2 text-xs text-[var(--ink)]`}
              onClick={() => {
                pausedRef.current = !pausedRef.current;
                setPaused(pausedRef.current);
              }}
            >
              {paused ? "Resume rotation" : "Pause rotation"}
            </button>
          ) : null}
        </div>
      </div>
      <details className="mt-2 text-sm">
        <summary className={`${focusRing} w-fit cursor-pointer rounded px-2 py-1 sm:ml-auto`}>
          {pinned.length} countries pinned · {legs.length} flights
        </summary>
        {pinned.length > 0 ? (
          <ul className="ml-7 list-disc py-2">
            {pinned.map(({ countryCode }) => (
              <li key={countryCode}>{getCountryByCode(countryCode)?.name ?? countryCode}</li>
            ))}
          </ul>
        ) : <p className="px-2 py-1">No countries pinned yet.</p>}
      </details>
    </section>
  );
}
