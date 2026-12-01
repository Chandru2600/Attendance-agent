import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface AcousticWaveform3DProps {
  frequencyHz?: number;
  active?: boolean;
  className?: string;
}

export const AcousticWaveform3D: React.FC<AcousticWaveform3DProps> = ({
  frequencyHz = 17500,
  active = true,
  className = 'w-full h-full min-h-[280px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 280;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.z = 4.5;
    camera.position.y = 0.5;
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const waveGroup = new THREE.Group();
    scene.add(waveGroup);

    // 1. Multiple 3D Harmonic Sine Curves
    const numLines = 7;
    const pointsPerLine = 120;
    const lines: THREE.Line[] = [];
    const lineGeometries: THREE.BufferGeometry[] = [];

    const palette = [
      new THREE.Color('#38bdf8'),
      new THREE.Color('#6366f1'),
      new THREE.Color('#a855f7'),
      new THREE.Color('#ec4899'),
      new THREE.Color('#06b6d4'),
      new THREE.Color('#10b981'),
      new THREE.Color('#818cf8'),
    ];

    for (let l = 0; l < numLines; l++) {
      const positions = new Float32Array(pointsPerLine * 3);
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      lineGeometries.push(geom);

      const mat = new THREE.LineBasicMaterial({
        color: palette[l % palette.length],
        transparent: true,
        opacity: 0.7 - l * 0.07,
        linewidth: 2,
      });

      const line = new THREE.Line(geom, mat);
      waveGroup.add(line);
      lines.push(line);
    }

    // 2. Sound Emitter Acoustic Rings
    const emitterRingGeom = new THREE.TorusGeometry(0.5, 0.015, 16, 48);
    const emitterRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#06b6d4'),
      transparent: true,
      opacity: 0.6,
    });
    const emitterRing = new THREE.Mesh(emitterRingGeom, emitterRingMat);
    emitterRing.position.set(-2, 0, 0);
    emitterRing.rotation.y = Math.PI / 2;
    waveGroup.add(emitterRing);

    // 3. Acoustic Particle Sprites
    const particleCount = 150;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let p = 0; p < particleCount; p++) {
      particlePositions[p * 3] = (Math.random() - 0.5) * 4;
      particlePositions[p * 3 + 1] = (Math.random() - 0.5) * 1.5;
      particlePositions[p * 3 + 2] = (Math.random() - 0.5) * 2;
    }
    const particleGeom = new THREE.BufferGeometry();
    particleGeom.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      size: 0.04,
      color: new THREE.Color('#38bdf8'),
      transparent: true,
      opacity: 0.5,
    });
    const particleCloud = new THREE.Points(particleGeom, particleMat);
    waveGroup.add(particleCloud);

    // Resize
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
      const elapsed = clock.getElapsedTime();

      // Update harmonic waves
      for (let l = 0; l < numLines; l++) {
        const geom = lineGeometries[l];
        const posAttr = geom.attributes.position as THREE.BufferAttribute;
        const positions = posAttr.array as Float32Array;

        const offsetL = (l - numLines / 2) * 0.18;
        const freqMultiplier = 3.5 + l * 0.4;
        const amp = active ? 0.35 + Math.sin(elapsed * 2 + l) * 0.08 : 0.05;

        for (let i = 0; i < pointsPerLine; i++) {
          const x = -2.2 + (i / (pointsPerLine - 1)) * 4.4;
          const wavePhase = elapsed * 4.5 - i * 0.12;
          const envelope = Math.sin((i / (pointsPerLine - 1)) * Math.PI); // Pinched at ends
          const y = Math.sin(wavePhase * freqMultiplier * 0.4) * amp * envelope + offsetL * 0.5;
          const z = Math.cos(wavePhase * 1.2) * 0.25 * envelope + offsetL;

          positions[i * 3] = x;
          positions[i * 3 + 1] = y;
          positions[i * 3 + 2] = z;
        }

        posAttr.needsUpdate = true;
      }

      // Emitter pulsing
      const ringScale = 1 + (Math.sin(elapsed * 6) + 1) * 0.2;
      emitterRing.scale.set(ringScale, ringScale, ringScale);

      // Subtle wave group rotation
      waveGroup.rotation.y = Math.sin(elapsed * 0.3) * 0.15;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [frequencyHz, active]);

  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${className}`}>
      <div ref={mountRef} className="w-full h-full flex items-center justify-center" />
      <div className="absolute top-2 left-3 text-[10px] font-mono text-purple-400/90 uppercase tracking-widest pointer-events-none flex items-center space-x-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse"></span>
        <span>Ultrasonic Acoustic Carrier</span>
      </div>
      <div className="absolute bottom-2 right-3 text-[10px] font-mono text-cyan-400/90 uppercase tracking-widest pointer-events-none">
        <span>{frequencyHz.toLocaleString()} Hz &bull; Wall-Bounded</span>
      </div>
    </div>
  );
};
