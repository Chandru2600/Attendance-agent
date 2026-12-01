import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface GeofenceGlobe3DProps {
  radiusMeters?: number;
  activeColor?: string;
  className?: string;
}

export const GeofenceGlobe3D: React.FC<GeofenceGlobe3DProps> = ({
  radiusMeters = 50,
  activeColor = '#3b82f6',
  className = 'w-full h-full min-h-[320px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 320;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 5.2;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    // 1. Wireframe Globe Sphere
    const globeGeom = new THREE.SphereGeometry(1.5, 24, 24);
    const globeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#1e293b'),
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const globeMesh = new THREE.Mesh(globeGeom, globeMat);
    globeGroup.add(globeMesh);

    // Inner glowing core
    const coreGeom = new THREE.SphereGeometry(1.35, 16, 16);
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#0f172a'),
      transparent: true,
      opacity: 0.7,
    });
    const coreMesh = new THREE.Mesh(coreGeom, coreMat);
    globeGroup.add(coreMesh);

    // 2. Latitude / Longitude Highlight Rings
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#38bdf8'),
      transparent: true,
      opacity: 0.45,
    });
    const equator = new THREE.Mesh(new THREE.TorusGeometry(1.51, 0.012, 16, 64), ringMat);
    equator.rotation.x = Math.PI / 2;
    globeGroup.add(equator);

    const meridian = new THREE.Mesh(new THREE.TorusGeometry(1.51, 0.012, 16, 64), ringMat);
    globeGroup.add(meridian);

    // 3. Inclined Satellite Orbital Ring
    const orbitGeom = new THREE.TorusGeometry(2.1, 0.012, 16, 80);
    const orbitMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#818cf8'),
      transparent: true,
      opacity: 0.6,
    });
    const orbitRing = new THREE.Mesh(orbitGeom, orbitMat);
    orbitRing.rotation.x = Math.PI / 3;
    orbitRing.rotation.y = Math.PI / 6;
    globeGroup.add(orbitRing);

    // GPS Satellite Models on the orbit ring
    const satCount = 3;
    const satellites: THREE.Mesh[] = [];
    const satMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#38bdf8') });
    for (let i = 0; i < satCount; i++) {
      const sat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.14), satMat);
      orbitRing.add(sat);
      satellites.push(sat);
    }

    // 4. Campus Beacon Target Point & Pulse Waves
    const beaconPin = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 16, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#10b981') })
    );
    beaconPin.position.set(0.6, 1.15, 0.75);
    globeGroup.add(beaconPin);

    // Radar Ripple Cone around beacon
    const rippleGeom = new THREE.RingGeometry(0.02, 0.35, 32);
    const rippleMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#10b981'),
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
    });
    const rippleMesh = new THREE.Mesh(rippleGeom, rippleMat);
    rippleMesh.position.copy(beaconPin.position);
    rippleMesh.lookAt(0, 0, 0);
    globeGroup.add(rippleMesh);

    // Mouse Interaction
    let mouseX = 0;
    let mouseY = 0;
    let targetRotY = 0;
    let targetRotX = 0;

    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      targetRotY = mouseX * 0.5;
      targetRotX = -mouseY * 0.4;
    };
    window.addEventListener('mousemove', onMouseMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let clock = new THREE.Clock();
    let animId: number;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Mouse parallax
      globeGroup.rotation.y += (targetRotY - globeGroup.rotation.y) * 0.05;
      globeGroup.rotation.x += (targetRotX - globeGroup.rotation.x) * 0.05;

      // Base globe spin
      globeMesh.rotation.y = elapsed * 0.12;

      // Satellites orbiting
      satellites.forEach((sat, idx) => {
        const angle = elapsed * 0.8 + (idx * Math.PI * 2) / satCount;
        sat.position.set(Math.cos(angle) * 2.1, Math.sin(angle) * 2.1, 0);
      });

      // Beacon ripple pulsing
      const rippleScale = 1 + (Math.sin(elapsed * 4) + 1) * 0.5;
      rippleMesh.scale.set(rippleScale, rippleScale, 1);
      rippleMat.opacity = Math.max(0.1, 0.8 - (rippleScale - 1) * 0.7);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [radiusMeters, activeColor]);

  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${className}`}>
      <div ref={mountRef} className="w-full h-full flex items-center justify-center" />
      <div className="absolute top-2 left-3 text-[10px] font-mono text-emerald-400/80 uppercase tracking-widest pointer-events-none flex items-center space-x-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
        <span>Satellite Geofence Lock</span>
      </div>
      <div className="absolute bottom-2 right-3 text-[10px] font-mono text-slate-400 uppercase tracking-widest pointer-events-none">
        <span>Boundary &le; {radiusMeters}m</span>
      </div>
    </div>
  );
};
