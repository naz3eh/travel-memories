"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import * as THREE from "three";
import { getCountryByCode } from "@/lib/countries";
import { collectFlightArcs, latLonToUnitVec3 } from "@/lib/flight-arcs";
import { prefersStaticGlobe } from "@/lib/globe-preferences";
import type { JourneyLeg, VisitedCountry } from "@/lib/types";
import { usePassports } from "@/lib/passport-store";

interface TravelGlobeProps {
  visitedCountries: VisitedCountry[];
  legs?: JourneyLeg[];
  height?: number;
  interactive?: boolean;
  onSelectCountry?: (code: string) => void;
  onInteractiveReady?: (control: HTMLDivElement) => void;
  variant?: "card" | "hero";
}

const noLegs: JourneyLeg[] = [];
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]";

function fadeRouteAtLimb(material: THREE.LineDashedMaterial, localCamera: THREE.Vector3) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.routeCamera = { value: localCamera };
    shader.vertexShader = `varying vec3 routePosition;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nroutePosition = position;",
    );
    shader.fragmentShader = `varying vec3 routePosition;\nuniform vec3 routeCamera;\n${shader.fragmentShader}`.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
       float facing = dot(normalize(routePosition), routeCamera);
       if (facing <= 1.04) discard;
       diffuseColor.a *= smoothstep(1.04, 1.55, facing);`,
    );
  };
}

/**
 * Painted Natural Earth atlas with embossed paper, theme lighting and dotted
 * great circles. The same endpoint vectors anchor every route and its pins.
 */
export function TravelGlobe({
  visitedCountries,
  legs = noLegs,
  height = 420,
  interactive = true,
  onSelectCountry,
  onInteractiveReady,
  variant = "card",
}: TravelGlobeProps) {
  const { themeMode } = usePassports();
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
    renderer.setClearColor(0x000000, 0);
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

    const night = themeMode === "night";
    // Day warmth belongs in the painted pigment, not a second yellow light
    // wash: multiplying the two turns sand orange and teal water green.
    scene.add(new THREE.AmbientLight(night ? 0xadc6dc : 0xffffff, night ? 1.1 : 1.8));
    const sun = new THREE.DirectionalLight(night ? 0xcbe9ff : 0xffffff, night ? 2 : 2.2);
    sun.position.set(night ? 3 : -3, 3, 5);
    scene.add(sun);

    const globeGroup = new THREE.Group();
    // Initial view matches the approved material study: 44°E, 21°N.
    globeGroup.rotation.set(21 * Math.PI / 180, -Math.PI / 2 - 44 * Math.PI / 180, 0);
    scene.add(globeGroup);
    let needsRender = true;

    // Original painted texture from public-domain Natural Earth coastlines.
    const sphereGeo = new THREE.SphereGeometry(1, 64, 44);
    const textureLoader = new THREE.TextureLoader();
    const texturePath = `/assets/v4/cache-v1/world-${themeMode}.webp`;
    const earthTex = textureLoader.load(texturePath, () => {
      needsRender = true;
    });
    earthTex.colorSpace = THREE.SRGBColorSpace;
    earthTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const paperBump = textureLoader.load("/assets/v4/cache-v1/crinkle.webp", () => { needsRender = true; });
    paperBump.wrapS = paperBump.wrapT = THREE.RepeatWrapping;
    paperBump.repeat.set(3, 1.5);
    const sphereMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      bumpMap: paperBump,
      bumpScale: .016,
      roughness: .95,
      metalness: 0,
    });
    globeGroup.add(new THREE.Mesh(sphereGeo, sphereMat));

    // Soft cream/sky Fresnel atmosphere rim (V3 spec)
    const atmosphereMat = new THREE.ShaderMaterial({
      vertexShader:
        "varying vec3 n; varying vec3 v; void main(){vec4 p=modelViewMatrix*vec4(position,1.0);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader:
        `varying vec3 n; varying vec3 v; void main(){float a=pow(1.0-max(0.0,dot(normalize(n),normalize(v))),3.2);gl_FragColor=vec4(0.78,0.88,0.92,a*${night ? "0.48" : "0.15"});}`,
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
    const pinMatVisited = new THREE.MeshBasicMaterial({ color: night ? 0xf6bd8c : 0xa34a35 });
    const pinMatTransit = new THREE.MeshBasicMaterial({ color: night ? 0xe9cfb3 : 0x8c6c4a });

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

    // Hand-dotted routes, clipped by the same front-hemisphere test as their pins.
    const localCamera = new THREE.Vector3();
    const hero = variant === "hero";
    const recentLegs = hero ? legs : [...legs].sort((a, b) => b.departureDate.localeCompare(a.departureDate));
    const { routes, endpoints } = collectFlightArcs(recentLegs, hero ? 64 : 10);
    const lineMat = new THREE.LineDashedMaterial({
      color: night ? 0xf4c9a3 : 0x9d4935, transparent: true, opacity: hero ? .92 : .5, depthWrite: false,
      dashSize: hero ? .009 : .006, gapSize: hero ? .018 : .025,
    });
    fadeRouteAtLimb(lineMat, localCamera);
    for (const points of routes.values()) {
      const curve = new THREE.CatmullRomCurve3(points);
      const geometry = new THREE.BufferGeometry().setFromPoints(curve.getSpacedPoints(160));
      const line = new THREE.Line(geometry, lineMat);
      line.computeLineDistances();
      globeGroup.add(line);
    }

    // Anchor dots at each route's airport endpoints.
    const airportDotGeo = new THREE.SphereGeometry(0.012, 10, 8);
    const airportDotMat = new THREE.MeshBasicMaterial({ color: night ? 0xffd7ad : 0xa34a35 });
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xffd3a1, transparent:true, opacity:night ? .18 : 0, depthWrite:false });
    const haloGeo = new THREE.SphereGeometry(.025, 10, 8);
    const airportDots: { mesh: THREE.Mesh; normal: THREE.Vector3 }[] = [];
    for (const normal of endpoints.values()) {
      const dot = new THREE.Mesh(airportDotGeo, airportDotMat);
      dot.position.copy(normal).multiplyScalar(1.008);
      globeGroup.add(dot);
      airportDots.push({ mesh: dot, normal });
      if (night) {
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.copy(dot.position);
        globeGroup.add(halo);
        airportDots.push({mesh:halo,normal});
      }
    }

    let dragPointerId: number | null = null;
    let prevX = 0;
    let prevY = 0;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const updateVisibilityAndRender = () => {
      globeGroup.updateMatrixWorld();
      globeGroup.worldToLocal(localCamera.copy(camera.position));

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
      // Fit the focus halo to the projected atmosphere, not the rectangular
      // WebGL viewport. Keep it inset where a narrow screen clips the sphere.
      const rimRadius = 1.028;
      const focalLength = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      const rimDiameter = 2 * focalLength * rimRadius / Math.sqrt(camera.position.z ** 2 - rimRadius ** 2);
      container.style.setProperty("--globe-focus-size", `${Math.max(0, Math.min(w - 12, h - 12, rimDiameter + 8))}px`);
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
    if (interactive) onInteractiveReady?.(container);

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
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
      earthTex.dispose();
      paperBump.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      pinGeo.dispose();
      pinMatVisited.dispose();
      pinMatTransit.dispose();
      airportDotGeo.dispose();
      airportDotMat.dispose();
      lineMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [fallback, visitedCountries, legs, height, interactive, onSelectCountry, onInteractiveReady, themeMode, variant]);

  return (
    <section aria-label="Travel globe" className={`travel-globe ${variant === "hero" ? "is-hero" : ""}`}>
      <div
        className="relative"
        style={{ height }}
      >
        {fallback ? (
          <div className="flex h-full items-center justify-center">
            <img
              src={`/assets/v4/cache-v1/globe-${variant === "hero" ? "" : "base-"}${themeMode}.webp`}
              alt={variant === "hero" ? "Painted atlas globe with Lisbon, Marrakesh, Istanbul and Mumbai marked" : "Painted atlas globe; your countries are listed below"}
              className="h-full w-full object-contain"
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
            className="globe-focus-target h-full w-full overflow-hidden"
            data-globe-canvas
          />
        )}
        {!fallback && hoveredName ? (
          <div className="font-mono-code pointer-events-none absolute left-4 top-4 rounded-full bg-[var(--ink)] px-3 py-1.5 text-xs text-[var(--paper)] shadow-md">
            {hoveredName}
          </div>
        ) : null}
        <div className="globe-guide pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-end gap-2">
          <p id={guideId} className="sr-only">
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
        <summary className={`${focusRing} w-fit cursor-pointer rounded px-2 py-1`}>
          {pinned.length} countries pinned · {legs.filter((leg) => leg.mode === "flight" && !leg.isHidden).length} flights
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
