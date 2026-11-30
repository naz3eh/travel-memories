"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { getCountryByCode } from "@/lib/countries";
import { findAirport } from "@/lib/airports";
import type { JourneyLeg, VisitedCountry } from "@/lib/types";

interface TravelGlobeProps {
  visitedCountries: VisitedCountry[];
  legs?: JourneyLeg[];
  height?: number;
  interactive?: boolean;
  onSelectCountry?: (code: string) => void;
}

function latLngToVec3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

/**
 * Interactive Three.js 3D Globe with NASA Blue Marble texture, visited country pins,
 * and great-circle flight arcs. Gracefully falls back to static raster earth when
 * WebGL is unavailable or prefers-reduced-motion is active.
 */
export function TravelGlobe({
  visitedCountries,
  legs = [],
  height = 420,
  interactive = true,
  onSelectCountry,
}: TravelGlobeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      setFallback(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFallback(true);
      return;
    }

    const width = container.clientWidth || 440;
    const h = height;
    renderer.setSize(width, h, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / h, 0.1, 100);
    camera.position.set(0, 0.4, 3.15);

    const ambient = new THREE.AmbientLight(0xfff6eb, 1.35);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffe8d6, 1.1);
    sun.position.set(4, 2.5, 4);
    scene.add(sun);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const RADIUS = 1.05;
    const sphereGeo = new THREE.SphereGeometry(RADIUS, 48, 48);
    const textureLoader = new THREE.TextureLoader();
    const earthTex = textureLoader.load("/assets/earth/nasa-blue-marble-1024.webp");
    earthTex.colorSpace = THREE.SRGBColorSpace;
    const sphereMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const earthMesh = new THREE.Mesh(sphereGeo, sphereMat);
    globeGroup.add(earthMesh);

    // Subtle warm atmosphere halo
    const haloGeo = new THREE.SphereGeometry(RADIUS * 1.035, 36, 36);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xdceaf2,
      transparent: true,
      opacity: 0.16,
      side: THREE.BackSide,
    });
    globeGroup.add(new THREE.Mesh(haloGeo, haloMat));

    // Visited country pins
    const pinMeshes: { mesh: THREE.Mesh; code: string; name: string }[] = [];
    const pinGeo = new THREE.SphereGeometry(0.024, 12, 12);
    const pinMatVisited = new THREE.MeshBasicMaterial({ color: 0xbd503e });
    const pinMatTransit = new THREE.MeshBasicMaterial({ color: 0xf3c9ad });

    for (const vc of visitedCountries) {
      const info = getCountryByCode(vc.countryCode);
      if (!info) continue;
      const pos = latLngToVec3(info.lat, info.lng, RADIUS * 1.015);
      const pin = new THREE.Mesh(
        pinGeo,
        vc.status === "transit" ? pinMatTransit : pinMatVisited,
      );
      pin.position.copy(pos);
      globeGroup.add(pin);
      pinMeshes.push({ mesh: pin, code: info.code, name: `${info.flag} ${info.name}` });
    }

    // Great-circle flight arcs (cap to 45 for silky 60fps)
    const arcMat = new THREE.LineBasicMaterial({
      color: 0xf3c9ad,
      transparent: true,
      opacity: 0.65,
    });
    const uniqueRoutes = new Set<string>();
    let arcCount = 0;

    for (const leg of legs) {
      if (arcCount >= 45 || leg.isHidden) continue;
      const orig = findAirport(leg.originCode);
      const dest = findAirport(leg.divertedToCode || leg.destinationCode);
      if (!orig || !dest) continue;
      const routeKey = [orig.iata, dest.iata].sort().join("-");
      if (uniqueRoutes.has(routeKey)) continue;
      uniqueRoutes.add(routeKey);
      arcCount += 1;

      const start = latLngToVec3(orig.lat, orig.lng, RADIUS * 1.01);
      const end = latLngToVec3(dest.lat, dest.lng, RADIUS * 1.01);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const dist = start.distanceTo(end);
      mid.normalize().multiplyScalar(RADIUS * (1.06 + Math.min(0.32, dist * 0.16)));

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const points = curve.getPoints(28);
      const arcGeo = new THREE.BufferGeometry().setFromPoints(points);
      globeGroup.add(new THREE.Line(arcGeo, arcMat));
    }

    // Start facing Europe/Asia/Africa
    globeGroup.rotation.y = -1.1;
    globeGroup.rotation.x = 0.22;

    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (isDragging) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        globeGroup.rotation.y += dx * 0.006;
        globeGroup.rotation.x = Math.max(-1.1, Math.min(1.1, globeGroup.rotation.x + dy * 0.006));
        prevX = e.clientX;
        prevY = e.clientY;
        return;
      }

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pinMeshes.map((p) => p.mesh));
      if (hits.length > 0) {
        const found = pinMeshes.find((p) => p.mesh === hits[0].object);
        setHoveredName(found?.name ?? null);
        renderer.domElement.style.cursor = "pointer";
      } else {
        setHoveredName(null);
        renderer.domElement.style.cursor = interactive ? "grab" : "default";
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isDragging && Math.abs(e.clientX - prevX) < 3 && Math.abs(e.clientY - prevY) < 3 && onSelectCountry) {
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(pinMeshes.map((p) => p.mesh));
        if (hits.length > 0) {
          const found = pinMeshes.find((p) => p.mesh === hits[0].object);
          if (found) onSelectCountry(found.code);
        }
      }
      isDragging = false;
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    window.addEventListener("resize", onResize);
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);

    let raf = 0;
    const animate = () => {
      raf = window.requestAnimationFrame(animate);
      if (!isDragging) {
        globeGroup.rotation.y += 0.0018;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", onResize);
      resizeObserver?.disconnect();
      renderer.dispose();
    };
  }, [visitedCountries, legs, height, interactive, onSelectCountry]);

  if (fallback) {
    return (
      <div
        className="relative flex items-center justify-center overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--sky)]/35"
        style={{ height }}
      >
        <img
          src="/assets/earth/earth-static.webp"
          alt="World globe showing visited countries"
          className="h-[84%] w-auto rounded-full object-contain shadow-xl"
        />
        <span className="font-mono-code absolute bottom-3 right-4 rounded-full bg-[var(--paper)]/90 px-3 py-1 text-[11px] uppercase tracking-[0.1em] text-[var(--ink)]">
          {visitedCountries.filter((c) => c.status !== "transit").length} countries pinned
        </span>
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-[var(--line)] bg-gradient-to-b from-[var(--sky)]/45 to-[var(--paper-warm)]"
      style={{ height }}
    >
      <div ref={containerRef} className="h-full w-full" />
      {hoveredName ? (
        <div className="font-mono-code pointer-events-none absolute left-4 top-4 rounded-full bg-[var(--ink)] px-3 py-1.5 text-xs text-[var(--paper)] shadow-md">
          {hoveredName}
        </div>
      ) : (
        <div className="font-mono-code pointer-events-none absolute bottom-3 left-4 rounded-full bg-[var(--paper)]/85 px-3 py-1 text-[11px] uppercase tracking-[0.1em] text-[var(--ink-soft)]">
          Drag to spin · {visitedCountries.filter((c) => c.status !== "transit").length} pinned · {legs.length} flights
        </div>
      )}
    </div>
  );
}
