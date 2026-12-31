// Scroll-driven 3D project ring for the hero.
// Each slab is a real project from the database (the same data the case-study dialog uses).
// Scroll turns the ring, the pointer leans it, hover lifts a slab, click opens its case study.
// Loaded only on capable devices by app.js; the page works without it.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const TEX_W = 1024;
const TEX_H = 640;
const INK = "#111010";
const PAPER = "#fbf9f3";
const SIGNAL = "#e8461e";
const SOFT = "#3a3833";
const MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
const SANS = "Inter, system-ui, sans-serif";

function readProjects() {
  const element = document.getElementById("projects-data");
  if (!element) return [];
  try {
    return JSON.parse(element.textContent);
  } catch {
    return [];
  }
}

// Greedy word wrap that stops at maxLines and adds an ellipsis when text is cut.
function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(" ") !== lines.join(" ")) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:]?$/, "")}…`;
  }
  return lines;
}

function drawSlab(project, index, total) {
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, TEX_W, TEX_H);
  ctx.fillStyle = SIGNAL;
  ctx.fillRect(0, 0, TEX_W, 16);

  ctx.fillStyle = INK;
  ctx.font = `500 28px ${MONO}`;
  ctx.fillText(`${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`, 60, 92);

  ctx.fillStyle = SIGNAL;
  ctx.font = `500 26px ${MONO}`;
  ctx.fillText((project.category_name || "Project").toUpperCase(), 60, 148);

  ctx.fillStyle = INK;
  ctx.font = `800 92px ${SANS}`;
  const titleLines = wrapLines(ctx, project.title, TEX_W - 120, 2);
  titleLines.forEach((line, i) => ctx.fillText(line, 58, 316 + i * 100));

  ctx.fillStyle = SOFT;
  ctx.font = `400 34px ${SANS}`;
  const taglineY = 316 + titleLines.length * 100 + 40;
  wrapLines(ctx, project.tagline, TEX_W - 120, 2).forEach((line, i) => ctx.fillText(line, 60, taglineY + i * 46));

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, TEX_W - 4, TEX_H - 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export async function mountHero(canvas) {
  const projects = readProjects();
  if (!projects.length) return null;

  try {
    await document.fonts.load(`800 92px Inter`);
    await document.fonts.load(`500 28px "JetBrains Mono"`);
  } catch {
    // Fonts are optional for the drawing; fall back to system faces.
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);

  const ambient = new THREE.AmbientLight(0xffffff, 1.4);
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(3, 5, 6);
  scene.add(ambient, key);

  const ring = new THREE.Group();
  scene.add(ring);

  const slabs = [];
  const textures = [];
  const materials = [];
  const geometry = new THREE.PlaneGeometry(2.7, 1.66);
  const backGeometry = new THREE.BoxGeometry(2.74, 1.7, 0.08);
  const backMaterial = new THREE.MeshStandardMaterial({ color: 0x111010, roughness: 0.7, metalness: 0.05 });

  projects.forEach((project, index) => {
    const texture = drawSlab(project, index, projects.length);
    textures.push(texture);
    const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    materials.push(material);

    const slab = new THREE.Group();
    const back = new THREE.Mesh(backGeometry, backMaterial);
    const face = new THREE.Mesh(geometry, material);
    face.position.z = 0.045;
    slab.add(back, face);
    slab.userData.slug = project.slug;
    slab.userData.face = face;
    slab.userData.baseScale = 1;
    slab.userData.hover = 0;

    const angle = (index / projects.length) * Math.PI * 2;
    slab.userData.angle = angle;
    slab.userData.index = index;
    slabs.push(slab);
    ring.add(slab);
  });

  // Faint dust in the air so the scene reads as a space, not a sticker.
  const dustCount = 160;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 20;
    dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 12;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 14;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.PointsMaterial({ color: 0x111010, size: 0.035, transparent: true, opacity: 0.35 });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  scene.add(dust);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(9, 9); // off-screen until the pointer moves
  const pointerTarget = { x: 0, y: 0 };
  const pointerSmooth = { x: 0, y: 0 };
  let hovered = null;
  let running = false;
  let visible = true;
  let frameId = 0;
  let ringRadius = 4.6;

  const layout = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    const narrow = width < 760;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // On wide screens, shift the scene right so the copy sits on the left.
    const offset = !narrow && width >= 1000 ? -width * 0.2 : 0;
    camera.setViewOffset(width, height, offset, 0, width, height);
    camera.updateProjectionMatrix();
    ringRadius = narrow ? 3.1 : 4.6;
    camera.position.set(0, narrow ? 0.9 : 0.6, narrow ? 12.5 : 10);
    camera.lookAt(0, 0, 0);
    slabs.forEach((slab) => {
      const angle = slab.userData.angle;
      slab.position.set(Math.sin(angle) * ringRadius, Math.sin(angle * 2) * 0.22, Math.cos(angle) * ringRadius);
      slab.rotation.y = angle;
    });
  };

  const onPointerMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width;
    const ny = (event.clientY - rect.top) / rect.height;
    pointer.set(nx * 2 - 1, -(ny * 2 - 1));
    if (event.pointerType === "mouse") {
      pointerTarget.x = (nx - 0.5) * 2;
      pointerTarget.y = (ny - 0.5) * 2;
    }
  };
  const onPointerLeave = () => {
    pointer.set(9, 9);
    pointerTarget.x = 0;
    pointerTarget.y = 0;
  };
  const onClick = (event) => {
    const rect = canvas.getBoundingClientRect();
    const hit = pick(event.clientX - rect.left, event.clientY - rect.top);
    if (hit) document.dispatchEvent(new CustomEvent("slab:open", { detail: hit.userData.slug }));
  };

  const pick = (x, y) => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    pointer.set((x / width) * 2 - 1, -(y / height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(slabs.map((slab) => slab.userData.face), false);
    return hits.length ? hits[0].object.parent : null;
  };

  const onHoverMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    const hit = pick(event.clientX - rect.left, event.clientY - rect.top);
    hovered = hit;
    canvas.style.cursor = hit ? "pointer" : "";
  };

  // Scroll progress across the hero: 0 at the top, 1 when the hero has scrolled away.
  const scrollProgress = () => {
    const heroHeight = canvas.parentElement ? canvas.parentElement.offsetHeight : window.innerHeight;
    return Math.min(1.5, Math.max(0, window.scrollY / Math.max(1, heroHeight)));
  };

  const tick = () => {
    frameId = 0;
    if (!running) return;
    const time = performance.now() * 0.001;

    pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.06;
    pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.06;

    const spin = scrollProgress() * Math.PI * 1.1 + time * 0.05;
    ring.rotation.y = spin + pointerSmooth.x * 0.18;
    ring.rotation.x = -0.1 + pointerSmooth.y * 0.06;
    dust.rotation.y = time * 0.02;

    slabs.forEach((slab) => {
      const target = slab === hovered ? 1 : 0;
      slab.userData.hover += (target - slab.userData.hover) * 0.12;
      const scale = 1 + slab.userData.hover * 0.07;
      slab.scale.setScalar(scale);
    });

    renderer.render(scene, camera);
    frameId = requestAnimationFrame(tick);
  };

  const start = () => {
    if (running || !visible || document.hidden) return;
    running = true;
    frameId = requestAnimationFrame(tick);
  };
  const stop = () => {
    running = false;
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
  };

  const visibilityObserver = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    },
    { threshold: 0 }
  );
  visibilityObserver.observe(canvas);

  const onVisibilityChange = () => {
    if (document.hidden) stop();
    else start();
  };

  const resizeObserver = new ResizeObserver(() => layout());
  resizeObserver.observe(canvas);

  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointermove", onHoverMove);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("click", onClick);
  document.addEventListener("visibilitychange", onVisibilityChange);

  layout();
  start();

  return {
    dispose() {
      stop();
      visibilityObserver.disconnect();
      resizeObserver.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointermove", onHoverMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      geometry.dispose();
      backGeometry.dispose();
      backMaterial.dispose();
      dustGeometry.dispose();
      dustMaterial.dispose();
      textures.forEach((texture) => texture.dispose());
      materials.forEach((material) => material.dispose());
      renderer.dispose();
    },
  };
}
