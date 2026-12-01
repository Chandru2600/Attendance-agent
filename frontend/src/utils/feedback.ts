/**
 * Lightweight Zero-Dependency Mobile Confetti & Haptic Feedback Engine
 */

export const triggerHaptic = (type: 'success' | 'error' | 'click' = 'click') => {
  if (typeof window !== 'undefined' && 'navigator' in window && 'vibrate' in navigator) {
    try {
      if (type === 'success') {
        navigator.vibrate([70, 30, 70, 30, 140]);
      } else if (type === 'error') {
        navigator.vibrate([180, 80, 180]);
      } else {
        navigator.vibrate(35);
      }
    } catch (e) {
      // Vibration not permitted or ignored by device
    }
  }
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  opacity: number;
}

export const triggerConfetti = (durationMs = 2800) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const canvas = document.createElement('canvas');
  canvas.id = 'confetti-canvas';
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '99999';
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const width = (canvas.width = window.innerWidth);
  const height = (canvas.height = window.innerHeight);

  const colors = [
    '#10B981', // Emerald
    '#6366F1', // Indigo
    '#3B82F6', // Blue
    '#F59E0B', // Amber
    '#EC4899', // Pink
    '#06B6D4', // Cyan
    '#A855F7', // Purple
  ];

  const particles: Particle[] = [];
  const particleCount = Math.min(100, Math.floor(width / 5));

  for (let i = 0; i < particleCount; i++) {
    const angle = Math.random() * Math.PI - Math.PI / 2; // Fan out upwards
    const speed = 7 + Math.random() * 9;
    particles.push({
      x: width * 0.5 + (Math.random() - 0.5) * 80,
      y: height * 0.45 + (Math.random() - 0.5) * 40,
      vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1),
      vy: -Math.abs(Math.sin(angle) * speed) - 4,
      size: 5 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      vRot: (Math.random() - 0.5) * 12,
      opacity: 1,
    });
  }

  const startTime = performance.now();

  const render = (now: number) => {
    const elapsed = now - startTime;
    if (elapsed > durationMs) {
      canvas.remove();
      return;
    }

    const fadeStart = durationMs * 0.65;
    const progressFade = elapsed > fadeStart ? 1 - (elapsed - fadeStart) / (durationMs - fadeStart) : 1;

    ctx.clearRect(0, 0, width, height);

    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.35; // Gravity
      p.vx *= 0.985; // Air friction
      p.rotation += p.vRot;
      p.opacity = Math.max(0, progressFade);

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.globalAlpha = p.opacity;
      ctx.fillStyle = p.color;

      // Draw rounded particle rectangle
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    });

    requestAnimationFrame(render);
  };

  requestAnimationFrame(render);
};
