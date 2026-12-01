import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface BiometricHologram3DProps {
  scanning?: boolean;
  activeColor?: string;
  className?: string;
}

export const BiometricHologram3D: React.FC<BiometricHologram3DProps> = ({
  scanning = true,
  activeColor = '#06b6d4',
  className = 'w-full h-full min-h-[320px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 320;

    // Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 4.8;
    camera.position.y = 0.2;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // Group for mouse parallax rotation
    const hologramGroup = new THREE.Group();
    scene.add(hologramGroup);

    // 1. Geodesic Sphere Face Geometry (Holographic Wireframe Head)
    const headGeom = new THREE.IcosahedronGeometry(1.4, 3);
    const wireframeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(activeColor),
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const headMesh = new THREE.Mesh(headGeom, wireframeMat);
    hologramGroup.add(headMesh);

    // 2. Inner Glowing Core Sphere
    const innerGeom = new THREE.IcosahedronGeometry(1.1, 2);
    const innerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#4f46e5'),
      wireframe: true,
      transparent: true,
      opacity: 0.15,
    });
    const innerMesh = new THREE.Mesh(innerGeom, innerMat);
    hologramGroup.add(innerMesh);

    // 3. 68 Biometric Facial Landmark Point Clouds
    const landmarkCount = 68;
    const landmarkPositions = new Float32Array(landmarkCount * 3);
    const landmarkColors = new Float32Array(landmarkCount * 3);
    const c1 = new THREE.Color(activeColor);
    const c2 = new THREE.Color('#818cf8');

    for (let i = 0; i < landmarkCount; i++) {
      // Distribute points on front hemisphere approximating face landmarks
      const u = Math.random();
      const v = Math.random();
      const theta = (u - 0.5) * Math.PI * 0.9;
      const phi = (v - 0.5) * Math.PI * 0.7;

      const r = 1.42 + (Math.random() - 0.5) * 0.08;
      const x = r * Math.sin(theta) * Math.cos(phi);
      const y = r * Math.sin(phi);
      const z = Math.abs(r * Math.cos(theta) * Math.cos(phi));

      landmarkPositions[i * 3] = x;
      landmarkPositions[i * 3 + 1] = y;
      landmarkPositions[i * 3 + 2] = z;

      const lerped = c1.clone().lerp(c2, Math.random());
      landmarkColors[i * 3] = lerped.r;
      landmarkColors[i * 3 + 1] = lerped.g;
      landmarkColors[i * 3 + 2] = lerped.b;
    }

    const landmarkGeom = new THREE.BufferGeometry();
    landmarkGeom.setAttribute('position', new THREE.BufferAttribute(landmarkPositions, 3));
    landmarkGeom.setAttribute('color', new THREE.BufferAttribute(landmarkColors, 3));

    const landmarkMat = new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
    });
    const landmarkPoints = new THREE.Points(landmarkGeom, landmarkMat);
    hologramGroup.add(landmarkPoints);

    // 4. Horizontal Laser Scanline Ring
    const ringGeom = new THREE.TorusGeometry(1.6, 0.015, 16, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(activeColor),
      transparent: true,
      opacity: 0.85,
    });
    const scanRing = new THREE.Mesh(ringGeom, ringMat);
    scanRing.rotation.x = Math.PI / 2;
    hologramGroup.add(scanRing);

    // 5. Outer Target Focus Circles
    const outerRingGeom = new THREE.RingGeometry(1.9, 1.93, 48);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#6366f1'),
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const outerRing = new THREE.Mesh(outerRingGeom, outerRingMat);
    hologramGroup.add(outerRing);

    // Target Crosshair ticks
    const tickMat = new THREE.LineBasicMaterial({ color: new THREE.Color('#38bdf8'), transparent: true, opacity: 0.5 });
    for (let a = 0; a < 4; a++) {
      const angle = (a * Math.PI) / 2;
      const pts = [
        new THREE.Vector3(Math.cos(angle) * 1.8, Math.sin(angle) * 1.8, 0),
        new THREE.Vector3(Math.cos(angle) * 2.05, Math.sin(angle) * 2.05, 0),
      ];
      const tickGeom = new THREE.BufferGeometry().setFromPoints(pts);
      const tickLine = new THREE.Line(tickGeom, tickMat);
      hologramGroup.add(tickLine);
    }

    // Mouse Interaction
    let mouseX = 0;
    let mouseY = 0;
    let targetRotationX = 0;
    let targetRotationY = 0;

    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      targetRotationY = mouseX * 0.45;
      targetRotationX = -mouseY * 0.35;
    };

    window.addEventListener('mousemove', onMouseMove);

    // Resize Handler
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation Loop
    let clock = new THREE.Clock();
    let animId: number;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Smooth mouse parallax rotation
      hologramGroup.rotation.y += (targetRotationY - hologramGroup.rotation.y) * 0.05;
      hologramGroup.rotation.x += (targetRotationX - hologramGroup.rotation.x) * 0.05;

      // Base idle subtle spin
      headMesh.rotation.y = elapsedTime * 0.15;
      innerMesh.rotation.y = -elapsedTime * 0.22;
      innerMesh.rotation.x = Math.sin(elapsedTime * 0.3) * 0.1;

      // Laser Scan Ring vertical cycle
      if (scanning) {
        scanRing.position.y = Math.sin(elapsedTime * 2.2) * 1.35;
        scanRing.material.opacity = 0.45 + Math.abs(Math.sin(elapsedTime * 4.4)) * 0.45;
      }

      // Outer focus ring slow reverse rotation
      outerRing.rotation.z = -elapsedTime * 0.2;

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
  }, [scanning, activeColor]);

  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${className}`}>
      <div ref={mountRef} className="w-full h-full flex items-center justify-center" />
      {/* Cybernetic HUD labels */}
      <div className="absolute top-2 left-3 text-[10px] font-mono text-cyan-400/80 uppercase tracking-widest pointer-events-none flex items-center space-x-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"></span>
        <span>Biometric 128-D Embedding</span>
      </div>
      <div className="absolute bottom-2 right-3 text-[10px] font-mono text-indigo-400/80 uppercase tracking-widest pointer-events-none">
        <span>Cosine Sim &ge; 70%</span>
      </div>
    </div>
  );
};
