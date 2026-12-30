// 3D hero: a night road seen from the driver's seat. Lane dashes flow toward the viewer,
// edge lines and a perspective grid give depth, and a low amber sun sits on the horizon.
// Pauses when off screen or the tab is hidden; GPU resources are released on dispose().
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const BG = 0x07070d;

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
  scene.fog = new THREE.Fog(BG, 7, 26);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 120);
  camera.position.set(0, 1.5, 5);

  // Perspective grid on the ground plane.
  const grid = new THREE.GridHelper(90, 45, 0x2b2350, 0x15152b);
  grid.position.y = 0;
  scene.add(grid);

  // Solid edge lines of the road.
  const edgePoints = [];
  [-2.6, 2.6].forEach((x) => {
    edgePoints.push(new THREE.Vector3(x, 0.01, -70), new THREE.Vector3(x, 0.01, 6));
  });
  const edgeGeometry = new THREE.BufferGeometry().setFromPoints(edgePoints);
  const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.45 });
  const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
  scene.add(edges);

  // Centre dashes: one InstancedMesh, moved on the CPU each frame (cheap at this count).
  const dashCount = isSmall ? 16 : 26;
  const spacing = 2.4;
  const cycle = dashCount * spacing;
  const dashGeometry = new THREE.PlaneGeometry(0.1, 1.1);
  dashGeometry.rotateX(-Math.PI / 2);
  const dashMaterial = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 });
  const dashes = new THREE.InstancedMesh(dashGeometry, dashMaterial, dashCount);
  scene.add(dashes);
  const matrix = new THREE.Matrix4();

  // Low amber sun on the horizon.
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(2.2, 64),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.16, depthWrite: false })
  );
  sun.position.set(0, 1.4, -38);
  scene.add(sun);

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

    pointer.x += (pointer.targetX - pointer.x) * 0.04;
    pointer.y += (pointer.targetY - pointer.y) * 0.04;
    camera.position.x = pointer.x * 1.2;
    camera.position.y = 1.5 - pointer.y * 0.4;
    camera.lookAt(pointer.x * 0.6, 0.9, -12);

    // Dashes travel toward the viewer and wrap around at the far end.
    for (let i = 0; i < dashCount; i += 1) {
      const travelled = (time * 9 + i * spacing) % cycle;
      const z = 4 - travelled;
      matrix.makeTranslation(0, 0.01, z);
      dashes.setMatrixAt(i, matrix);
    }
    dashes.instanceMatrix.needsUpdate = true;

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
      grid.geometry.dispose();
      grid.material.dispose();
      edgeGeometry.dispose();
      edgeMaterial.dispose();
      dashGeometry.dispose();
      dashMaterial.dispose();
      dashes.dispose();
      sun.geometry.dispose();
      sun.material.dispose();
      renderer.dispose();
    },
  };
}
