import * as THREE from 'three';

const DESKTOP_PARTICLE_COUNT = 96;
const MOBILE_PARTICLE_COUNT = 48; // 50% reduction under 768px
const MOBILE_BREAKPOINT = 768;
const CONNECTION_DISTANCE = 3.2;
const BOUNDS = { x: 11, y: 7, z: 6 };

const COLOR_VIOLET = new THREE.Color('#8b5cf6');
const COLOR_CYAN = new THREE.Color('#22d3ee');

/**
 * Generates a soft radial glow texture for particle sprites.
 */
function createGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.25, 'rgba(216, 240, 255, 0.85)');
  gradient.addColorStop(0.6, 'rgba(139, 92, 246, 0.25)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Mounts an animated, mouse-reactive Three.js particle network on a fixed canvas.
 * Returns a cleanup/dispose function.
 */
export function initParticleScene(container = document.body) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'bg-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.prepend(canvas);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.z = 11;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const group = new THREE.Group();
  scene.add(group);

  const glowTexture = createGlowTexture();
  const pointsMaterial = new THREE.PointsMaterial({
    size: 0.28,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });

  const lineMaterial = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Particle network state
  let isMobile = window.innerWidth < MOBILE_BREAKPOINT;
  let particleCount = isMobile ? MOBILE_PARTICLE_COUNT : DESKTOP_PARTICLE_COUNT;
  let positions;
  let velocities;
  let nodeColors;
  let linePositions;
  let lineColors;
  let pointsGeometry;
  let lineGeometry;
  let pointsMesh;
  let lineMesh;

  const buildNetwork = (count) => {
    if (pointsMesh) {
      group.remove(pointsMesh);
      pointsGeometry.dispose();
    }
    if (lineMesh) {
      group.remove(lineMesh);
      lineGeometry.dispose();
    }

    particleCount = count;
    positions = new Float32Array(count * 3);
    velocities = new Float32Array(count * 3);
    nodeColors = new Float32Array(count * 3);

    const maxSegments = (count * (count - 1)) / 2;
    linePositions = new Float32Array(maxSegments * 6);
    lineColors = new Float32Array(maxSegments * 6);

    const tempColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * BOUNDS.x * 2;
      positions[i3 + 1] = (Math.random() - 0.5) * BOUNDS.y * 2;
      positions[i3 + 2] = (Math.random() - 0.5) * BOUNDS.z * 2;

      velocities[i3] = (Math.random() - 0.5) * 0.009;
      velocities[i3 + 1] = (Math.random() - 0.5) * 0.009;
      velocities[i3 + 2] = (Math.random() - 0.5) * 0.006;

      tempColor.copy(COLOR_VIOLET).lerp(COLOR_CYAN, Math.random());
      nodeColors[i3] = tempColor.r;
      nodeColors[i3 + 1] = tempColor.g;
      nodeColors[i3 + 2] = tempColor.b;
    }

    pointsGeometry = new THREE.BufferGeometry();
    pointsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pointsGeometry.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3));
    pointsMesh = new THREE.Points(pointsGeometry, pointsMaterial);
    group.add(pointsMesh);

    lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    lineGeometry.setDrawRange(0, 0);
    lineMesh = new THREE.LineSegments(lineGeometry, lineMaterial);
    group.add(lineMesh);
  };

  buildNetwork(particleCount);

  // Mouse parallax tracking (lerped for smoothness)
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

  const onPointerMove = (event) => {
    pointer.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.targetY = -(event.clientY / window.innerHeight) * 2 + 1;
  };

  const onResize = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);

    const nextIsMobile = width < MOBILE_BREAKPOINT;
    if (nextIsMobile !== isMobile) {
      isMobile = nextIsMobile;
      buildNetwork(isMobile ? MOBILE_PARTICLE_COUNT : DESKTOP_PARTICLE_COUNT);
    }

    if (reducedMotion) {
      updateConnections();
      renderer.render(scene, camera);
    }
  };

  const maxDistSq = CONNECTION_DISTANCE * CONNECTION_DISTANCE;

  const updatePositions = () => {
    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      positions[i3] += velocities[i3];
      positions[i3 + 1] += velocities[i3 + 1];
      positions[i3 + 2] += velocities[i3 + 2];

      if (positions[i3] > BOUNDS.x || positions[i3] < -BOUNDS.x) velocities[i3] *= -1;
      if (positions[i3 + 1] > BOUNDS.y || positions[i3 + 1] < -BOUNDS.y) velocities[i3 + 1] *= -1;
      if (positions[i3 + 2] > BOUNDS.z || positions[i3 + 2] < -BOUNDS.z) velocities[i3 + 2] *= -1;
    }
    pointsGeometry.attributes.position.needsUpdate = true;
  };

  const updateConnections = () => {
    let vertexOffset = 0;

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const ax = positions[i3];
      const ay = positions[i3 + 1];
      const az = positions[i3 + 2];

      for (let j = i + 1; j < particleCount; j++) {
        const j3 = j * 3;
        const dx = ax - positions[j3];
        const dy = ay - positions[j3 + 1];
        const dz = az - positions[j3 + 2];
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < maxDistSq) {
          const alpha = 1 - Math.sqrt(distSq) / CONNECTION_DISTANCE;

          linePositions[vertexOffset] = ax;
          linePositions[vertexOffset + 1] = ay;
          linePositions[vertexOffset + 2] = az;

          linePositions[vertexOffset + 3] = positions[j3];
          linePositions[vertexOffset + 4] = positions[j3 + 1];
          linePositions[vertexOffset + 5] = positions[j3 + 2];

          lineColors[vertexOffset] = nodeColors[i3] * alpha;
          lineColors[vertexOffset + 1] = nodeColors[i3 + 1] * alpha;
          lineColors[vertexOffset + 2] = nodeColors[i3 + 2] * alpha;

          lineColors[vertexOffset + 3] = nodeColors[j3] * alpha;
          lineColors[vertexOffset + 4] = nodeColors[j3 + 1] * alpha;
          lineColors[vertexOffset + 5] = nodeColors[j3 + 2] * alpha;

          vertexOffset += 6;
        }
      }
    }

    lineGeometry.setDrawRange(0, vertexOffset / 3);
    lineGeometry.attributes.position.needsUpdate = true;
    lineGeometry.attributes.color.needsUpdate = true;
  };

  let rafId = null;
  let isPaused = false;
  let isDisposed = false;

  const renderFrame = () => {
    if (isPaused || isDisposed) return;

    updatePositions();
    updateConnections();

    pointer.x += (pointer.targetX - pointer.x) * 0.04;
    pointer.y += (pointer.targetY - pointer.y) * 0.04;

    group.rotation.y = pointer.x * 0.12;
    group.rotation.x = -pointer.y * 0.08;
    camera.position.x = pointer.x * 0.55;
    camera.position.y = pointer.y * 0.35;
    camera.lookAt(scene.position);

    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(renderFrame);
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      isPaused = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      isPaused = false;
      if (!reducedMotion && !isDisposed && rafId === null) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    }
  };

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Initial render
  updateConnections();
  renderer.render(scene, camera);

  if (!reducedMotion && !document.hidden) {
    rafId = window.requestAnimationFrame(renderFrame);
  }

  return function dispose() {
    isDisposed = true;
    isPaused = true;

    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }

    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('visibilitychange', onVisibilityChange);

    if (pointsGeometry) pointsGeometry.dispose();
    if (lineGeometry) lineGeometry.dispose();
    pointsMaterial.dispose();
    lineMaterial.dispose();
    glowTexture.dispose();
    renderer.dispose();

    if (canvas.parentNode) {
      canvas.parentNode.removeChild(canvas);
    }
  };
}
