// 3D hero: a wireframe core, an orbiting shell and a particle field, drawn with Three.js.
// Pauses when the canvas is off screen or the tab is hidden, and disposes GPU resources on teardown.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

export function mountHero(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    return null;
  }

  const isSmall = window.matchMedia("(max-width: 640px)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.z = 7;

  const cyan = new THREE.Color("#22d3ee");
  const violet = new THREE.Color("#8b5cf6");
  const amber = new THREE.Color("#f59e0b");

  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.5, 2),
    new THREE.MeshBasicMaterial({ color: cyan, wireframe: true, transparent: true, opacity: 0.6 })
  );
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.3, 0),
    new THREE.MeshBasicMaterial({ color: violet, wireframe: true, transparent: true, opacity: 0.3 })
  );
  group.add(core, shell);
  scene.add(group);

  const count = isSmall ? 350 : 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const radius = 3 + Math.random() * 4;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: amber,
    size: 0.035,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const onPointerMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer.targetX = (event.clientX - rect.left) / rect.width - 0.5;
    pointer.targetY = (event.clientY - rect.top) / rect.height - 0.5;
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  const resize = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  const start = performance.now();
  let frameId = 0;
  let onScreen = true;

  const render = () => {
    frameId = requestAnimationFrame(render);
    const time = (performance.now() - start) / 1000;
    pointer.x += (pointer.targetX - pointer.x) * 0.05;
    pointer.y += (pointer.targetY - pointer.y) * 0.05;

    group.rotation.y = time * 0.15 + pointer.x * 0.6;
    group.rotation.x = pointer.y * 0.35;
    core.rotation.z = time * 0.2;
    shell.rotation.y = -time * 0.1;
    particles.rotation.y = -time * 0.04;

    renderer.render(scene, camera);
  };

  const play = () => {
    if (!frameId && onScreen && document.visibilityState === "visible") {
      frameId = requestAnimationFrame(render);
    }
  };
  const pause = () => {
    cancelAnimationFrame(frameId);
    frameId = 0;
  };

  const intersectionObserver = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) play();
    else pause();
  });
  intersectionObserver.observe(canvas);

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") play();
    else pause();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  play();

  return {
    dispose() {
      pause();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      core.geometry.dispose();
      core.material.dispose();
      shell.geometry.dispose();
      shell.material.dispose();
      particleGeometry.dispose();
      particleMaterial.dispose();
      renderer.dispose();
    },
  };
}
