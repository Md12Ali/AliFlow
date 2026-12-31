// Ali.codes front-end controller. Progressive enhancement: the page works without this file.
// Motion respects prefers-reduced-motion; the Three.js project ring loads only on capable devices.

document.documentElement.classList.add("js");

const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointerQuery = window.matchMedia("(pointer: fine)");
const prefersReducedMotion = () => reduceMotionQuery.matches;

/* ---------- Sound and haptics (muted by default, user-triggered) ---------- */
let soundOn = false;
let audioContext = null;

function playBlip(frequency = 880, duration = 0.05, volume = 0.03) {
  if (!soundOn) return;
  try {
    audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === "suspended") audioContext.resume();
    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  } catch {
    // Audio is optional; ignore devices that refuse an AudioContext.
  }
}

function initSound() {
  const toggle = document.getElementById("sound-toggle");
  if (!toggle) return;
  const label = toggle.querySelector(".state");

  toggle.addEventListener("click", () => {
    soundOn = !soundOn;
    toggle.setAttribute("aria-pressed", String(soundOn));
    if (label) label.textContent = soundOn ? "on" : "off";
    if (soundOn) playBlip(660, 0.08, 0.04);
  });

  document.querySelectorAll(".btn, .chip").forEach((element) => {
    element.addEventListener("click", () => {
      playBlip(520, 0.08, 0.04);
      if (soundOn && navigator.vibrate) navigator.vibrate(10);
    });
  });

  if (finePointerQuery.matches) {
    document.querySelectorAll(".grid-cards > .card").forEach((card) => {
      card.addEventListener("pointerenter", () => playBlip(740, 0.05, 0.015));
    });
  }
}

/* ---------- Navigation ---------- */
function initNav() {
  const toggle = document.getElementById("nav-toggle");
  const nav = document.getElementById("site-nav");
  if (!toggle || !nav) return;

  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
}

/* ---------- Scroll reveal ---------- */
function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window) || prefersReducedMotion()) {
    items.forEach((item) => item.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
  );
  items.forEach((item) => observer.observe(item));
}

/* ---------- Pointer tilt and magnetic CTAs (fine pointers only) ---------- */
function initTilt() {
  if (prefersReducedMotion() || !finePointerQuery.matches) return;
  const maxDegrees = 6;

  document.querySelectorAll(".tilt").forEach((element) => {
    element.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      const rect = element.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;
      element.style.setProperty("--ry", `${(px * maxDegrees * 2).toFixed(2)}deg`);
      element.style.setProperty("--rx", `${(-py * maxDegrees * 2).toFixed(2)}deg`);
    });
    element.addEventListener("pointerleave", () => {
      element.style.setProperty("--rx", "0deg");
      element.style.setProperty("--ry", "0deg");
    });
  });
}

function initMagnetic() {
  if (prefersReducedMotion() || !finePointerQuery.matches) return;

  document.querySelectorAll(".magnetic").forEach((element) => {
    element.addEventListener("pointermove", (event) => {
      const rect = element.getBoundingClientRect();
      const x = event.clientX - (rect.left + rect.width / 2);
      const y = event.clientY - (rect.top + rect.height / 2);
      element.style.transform = `translate3d(${(x * 0.22).toFixed(1)}px, ${(y * 0.28).toFixed(1)}px, 0)`;
    });
    element.addEventListener("pointerleave", () => {
      element.style.transform = "";
    });
  });
}

/* ---------- Layered scroll parallax (transform only, one update per frame) ---------- */
function initParallax() {
  if (prefersReducedMotion()) return;
  const layers = Array.from(document.querySelectorAll("[data-speed]"));
  if (!layers.length) return;

  let queued = false;
  const update = () => {
    queued = false;
    const middle = window.innerHeight / 2;
    layers.forEach((layer) => {
      const rect = layer.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      const offset = (rect.top + rect.height / 2 - middle) * Number(layer.dataset.speed);
      layer.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    });
  };
  const request = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };

  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  update();
}

/* ---------- Filterable showcase ---------- */
function initFilter() {
  const buttons = Array.from(document.querySelectorAll("[data-filter]"));
  const cards = Array.from(document.querySelectorAll(".grid-cards > .card"));
  const count = document.getElementById("showcase-count");
  if (!buttons.length) return;

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset.filter;
      buttons.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));

      let visible = 0;
      cards.forEach((card) => {
        const match = value === "all" || card.dataset.category === value;
        card.hidden = !match;
        if (match) visible += 1;
      });
      if (count) {
        count.textContent = `Showing ${visible} ${visible === 1 ? "project" : "projects"}`;
      }
    });
  });
}

/* ---------- Case-study dialog (built with textContent, never innerHTML) ---------- */
function element(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  Object.entries(attributes).forEach(([name, value]) => {
    if (name === "class") node.className = value;
    else node.setAttribute(name, value);
  });
  children.forEach((child) => node.append(child));
  return node;
}

function renderCase(container, project) {
  const metrics = (project.metrics || []).map((metric) =>
    element("div", {}, element("dt", {}, metric.label), element("dd", {}, metric.value))
  );
  const tags = (project.tags || []).map((tag) => element("li", {}, tag));
  const links = [];
  if (project.live_url) {
    links.push(element("a", { class: "text-link", href: project.live_url, target: "_blank", rel: "noopener noreferrer" }, "Live site"));
  }
  if (project.repo_url) {
    links.push(element("a", { class: "text-link", href: project.repo_url, target: "_blank", rel: "noopener noreferrer" }, "Repository"));
  }

  container.replaceChildren(
    element("p", { class: "card-kicker" }, project.category_name || "Project"),
    element("h3", { id: "case-title" }, project.title),
    element("p", { class: "card-tagline" }, project.tagline),
    element("p", {}, project.summary),
    ...(project.architecture ? [element("h4", {}, "Architecture"), element("p", {}, project.architecture)] : []),
    ...(metrics.length ? [element("h4", {}, "Key metrics"), element("dl", { class: "metrics" }, ...metrics)] : []),
    ...(tags.length ? [element("h4", {}, "Stack"), element("ul", { class: "tags" }, ...tags)] : []),
    ...(links.length ? [element("p", { class: "card-actions" }, ...links)] : [])
  );
}

function initCaseStudies() {
  const dialog = document.getElementById("case-study");
  const content = document.getElementById("case-content");
  const dataElement = document.getElementById("projects-data");
  if (!dialog || !content || !dataElement) return;

  const projects = Object.fromEntries(JSON.parse(dataElement.textContent).map((project) => [project.slug, project]));
  let trigger = null;

  const open = (slug, origin) => {
    const project = projects[slug];
    if (!project) return;
    trigger = origin || null;
    renderCase(content, project);
    if (!dialog.open) dialog.showModal();
  };

  document.querySelectorAll("[data-case-slug]").forEach((button) => {
    button.addEventListener("click", () => open(button.dataset.caseSlug, button));
  });
  // The 3D ring dispatches this when a slab is clicked.
  document.addEventListener("slab:open", (event) => open(event.detail, null));

  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (trigger) trigger.focus();
  });
}

/* ---------- Inquiry form: validation feedback from the API, CSRF from the cookie ---------- */
function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

function initInquiryForm() {
  const form = document.getElementById("inquiry-form");
  const status = document.getElementById("form-status");
  const submit = document.getElementById("inquiry-submit");
  if (!form || !status || !submit) return;

  const clearErrors = () => {
    form.querySelectorAll(".field-error").forEach((error) => {
      error.hidden = true;
      error.textContent = "";
    });
    form.querySelectorAll("[aria-invalid]").forEach((input) => input.removeAttribute("aria-invalid"));
  };

  const showErrors = (fields) => {
    Object.entries(fields).forEach(([name, messages]) => {
      const error = document.getElementById(`${name}-error`);
      if (error) {
        error.textContent = messages.join(" ");
        error.hidden = false;
      }
      const input = form.elements.namedItem(name);
      if (input instanceof Element) input.setAttribute("aria-invalid", "true");
    });
  };

  const setStatus = (message, kind) => {
    status.textContent = message;
    status.className = `form-status ${kind ? `is-${kind}` : ""}`.trim();
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();
    setStatus("", "");

    const payload = Object.fromEntries(new FormData(form).entries());
    submit.disabled = true;
    submit.textContent = "Sending...";

    try {
      const response = await fetch("/api/inquiries/", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-CSRFToken": getCookie("csrftoken"),
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));

      if (response.status === 201) {
        setStatus(data.message || "Thanks, your enquiry is in.", "success");
        form.reset();
      } else if (response.status === 422) {
        showErrors(data.fields || {});
        setStatus(data.error || "Please fix the highlighted fields.", "error");
        const first = form.querySelector("[aria-invalid='true']");
        if (first) first.focus();
      } else {
        setStatus(data.error || "Something went wrong. Please try again.", "error");
      }
    } catch {
      setStatus("Network problem. Check your connection and try again.", "error");
    } finally {
      submit.disabled = false;
      submit.textContent = "Send enquiry";
    }
  });
}

/* ---------- 3D hero: only on capable devices, and only when motion is welcome ---------- */
function hasWebGL() {
  const probe = document.createElement("canvas");
  return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
}

function isLowPowerDevice() {
  const connection = navigator.connection;
  return (
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
    (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
    Boolean(connection && connection.saveData)
  );
}

async function initHeroScene() {
  const canvas = document.querySelector("[data-hero-canvas]");
  if (!canvas || prefersReducedMotion() || isLowPowerDevice() || !hasWebGL()) return;

  try {
    const { mountHero } = await import("./hero.js");
    const controller = await mountHero(canvas);
    if (controller) canvas.classList.add("is-ready");
  } catch (error) {
    // CDN blocked or WebGL failed: the CSS gradient fallback stays on screen.
    console.info("3D hero skipped:", error);
  }
}

/* ---------- Live API status: proves the back end is serving data ---------- */
async function initApiStatus() {
  const target = document.getElementById("api-status");
  if (!target) return;
  try {
    const response = await fetch("/api/projects/", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    target.textContent = `Live: the project API is serving ${data.count} published projects right now.`;
  } catch {
    target.textContent = "The project API is not reachable at the moment.";
  }
}

/* ---------- Boot ---------- */
initApiStatus();
initNav();
initReveal();
initTilt();
initMagnetic();
initParallax();
initFilter();
initCaseStudies();
initInquiryForm();
initSound();
initHeroScene();
