"use strict";
const canvas = document.getElementById("game");
let ctx = canvas.getContext("2d", { alpha: false });
const W = 1000,
  H = 680;
let canvasScale = 1;
let canvasScaleX = 1;
let canvasScaleY = 1;

function resizeCanvas() {
  const wrapper = canvas.parentElement;
  if (
    wrapper &&
    window.innerHeight <= 560 &&
    window.innerWidth > window.innerHeight
  ) {
    const availW = Math.max(100, wrapper.clientWidth - 6);
    const availH = Math.max(100, wrapper.clientHeight - 4);
    const fitW = Math.floor(Math.min(availW, availH * (W / H)));
    const fitH = Math.floor(fitW * (H / W));
    const targetW = `${fitW}px`;
    const targetH = `${fitH}px`;
    if (canvas.style.width !== targetW || canvas.style.height !== targetH) {
      canvas.style.width = targetW;
      canvas.style.height = targetH;
    }
  } else if (canvas.style.width !== "" || canvas.style.height !== "") {
    canvas.style.width = "";
    canvas.style.height = "";
  }

  // Usamos clientWidth / clientHeight (content-box real sin bordes) para evitar reescalado borroso
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  if (cssW === 0 || cssH === 0) return;

  const rawDpr = window.devicePixelRatio || 1;
  // Tope balanceado (1.5x a 2x) para máxima nitidez sin saturar la GPU
  const dpr = Math.min(Math.max(rawDpr, 1.5), 2);
  const displayW = Math.round(cssW * dpr);
  const displayH = Math.round(cssH * dpr);

  if (canvas.width !== displayW || canvas.height !== displayH) {
    canvas.width = displayW;
    canvas.height = displayH;
  }

  canvasScaleX = canvas.width / W;
  canvasScaleY = canvas.height / H;
  canvasScale = canvasScaleX;
  if (typeof positionKimunBubble === "function") positionKimunBubble();
}
const EMOJI_FONT =
  '"Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol",sans-serif';

const reducedMotionMql =
  typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
let prefersReducedMotion = reducedMotionMql ? reducedMotionMql.matches : false;
if (reducedMotionMql) {
  const onMotionChange = (e) => {
    prefersReducedMotion = Boolean(e.matches);
  };
  if (typeof reducedMotionMql.addEventListener === "function") {
    reducedMotionMql.addEventListener("change", onMotionChange);
  } else if (typeof reducedMotionMql.addListener === "function") {
    reducedMotionMql.addListener(onMotionChange);
  }
}

let isMuted = true,
  isLightTheme = true,
  fontLevel = 0,
  pixelSkin = false;

function updateSkinButton() {
  const btn = document.getElementById("btn-skin");
  if (!btn) return;
  btn.textContent = pixelSkin ? "🌿" : "🕹️";
  btn.title = pixelSkin
    ? "Cambiar a estilo Clásico"
    : "Cambiar a estilo Pixel Art";
  btn.setAttribute("aria-label", btn.title);
}
function toggleSkin() {
  pixelSkin = !pixelSkin;
  document.body.classList.toggle("pixel-skin", pixelSkin);
  try {
    localStorage.setItem("kimun_skin", pixelSkin ? "pixel" : "classic");
  } catch (_) {}
  updateSkinButton();
  if (typeof playSound === "function") playSound("pop");
  if (typeof showToast === "function") {
    showToast(
      pixelSkin ? "🕹️ Estilo Pixel Art activado" : "🌿 Estilo Clásico activado",
    );
  }
}
(function initSkin() {
  try {
    if (localStorage.getItem("kimun_skin") === "pixel") {
      pixelSkin = true;
      document.body.classList.add("pixel-skin");
    }
  } catch (_) {}
  updateSkinButton();
})();

function syncThemeUI() {
  const btn = document.getElementById("btn-theme");
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (isLightTheme) {
    document.body.classList.add("light-theme");
    if (btn) {
      btn.innerHTML = "<span>☀️</span> Tema Claro";
      btn.setAttribute("aria-pressed", "false");
    }
    if (metaTheme) metaTheme.setAttribute("content", "#dcecc9");
  } else {
    document.body.classList.remove("light-theme");
    if (btn) {
      btn.innerHTML = "<span>🌙</span> Tema Oscuro";
      btn.setAttribute("aria-pressed", "true");
    }
    if (metaTheme) metaTheme.setAttribute("content", "#141c24");
  }
  if (window.KimunA11y) window.KimunA11y.syncHighContrastUI();
}
function toggleTheme() {
  isLightTheme = !isLightTheme;
  try {
    localStorage.setItem("kimun_theme", isLightTheme ? "light" : "dark");
  } catch (_) {}
  syncThemeUI();
  const shopModal = document.getElementById("shop-modal");
  if (shopModal && shopModal.style.display === "flex") renderShop();
}
(function initTheme() {
  try {
    if (localStorage.getItem("kimun_theme") === "dark") {
      isLightTheme = false;
    }
  } catch (_) {}
  syncThemeUI();
})();

function syncSoundButtons() {
  const btn = document.getElementById("btn-sound");
  if (btn) {
    btn.innerHTML = isMuted
      ? "<span>🔇</span> Sonido OFF"
      : "<span>🔊</span> Sonido ON";
    btn.setAttribute("aria-pressed", String(!isMuted));
    btn.classList.toggle("active", !isMuted);
  }
  const floatBtn = document.getElementById("btn-floating-sound");
  if (floatBtn) {
    floatBtn.textContent = isMuted ? "🔇" : "🔊";
    floatBtn.classList.toggle("active", !isMuted);
    floatBtn.setAttribute("aria-pressed", String(!isMuted));
    floatBtn.title = isMuted ? "Activar efectos de sonido" : "Silenciar efectos de sonido";
    floatBtn.setAttribute("aria-label", floatBtn.title);
  }
}
function setSoundMuted(muted) {
  isMuted = Boolean(muted);
  if (!isMuted) initAudio();
  syncSoundButtons();
}
function toggleSound() {
  if (window.KimunClassroom && window.KimunClassroom.isSoundLocked()) {
    if (typeof showToast === "function") {
      showToast("🔇 Sonido bloqueado en silencio para esta sesión de clase");
    }
    return;
  }
  initAudio();
  isMuted = !isMuted;
  syncSoundButtons();
  if (!isMuted) playSound("pop");
}
syncSoundButtons();

function changeFontSize(dir) {
  if (dir === 1 && fontLevel < 2) fontLevel++;
  if (dir === -1 && fontLevel > 0) fontLevel--;
  document.body.classList.remove("large-text", "xlarge-text");
  if (fontLevel === 1) document.body.classList.add("large-text");
  if (fontLevel === 2) document.body.classList.add("xlarge-text");
  requestAnimationFrame(resizeCanvas);
}
function toggleGrayscale() {
  const willEnable = !document.body.classList.contains("grayscale");
  if (willEnable && window.KimunA11y && window.KimunA11y.isHighContrast()) {
    window.KimunA11y.toggleHighContrast(false, true);
  }
  document.body.classList.toggle("grayscale", willEnable);
  const btn = document.getElementById("btn-grayscale");
  if (btn) {
    btn.classList.toggle("active", willEnable);
    btn.setAttribute("aria-pressed", String(willEnable));
  }
}
function toggleHighlight() {
  document.body.classList.toggle("highlight-zones");
  document.getElementById("btn-highlight").classList.toggle("active");
}
function toggleCursor() {
  document.body.classList.toggle("big-cursor");
  document.getElementById("btn-cursor").classList.toggle("active");
}
function resetAccessibility() {
  fontLevel = 0;
  document.body.classList.remove(
    "large-text",
    "xlarge-text",
    "grayscale",
    "highlight-zones",
    "big-cursor",
    "high-contrast",
  );
  document
    .querySelectorAll(".acc-btn")
    .forEach((b) => b.classList.remove("active"));
  if (typeof state !== "undefined" && state.guideMode) {
    toggleGuideMode(false);
  }
  if (window.KimunA11y) window.KimunA11y.reset();
  if (window.KimunA11y2) window.KimunA11y2.reset();
  if (!isLightTheme) toggleTheme();
  requestAnimationFrame(resizeCanvas);
}
function switchAboutTab(index) {
  document
    .querySelectorAll("#about-modal .tab-btn")
    .forEach((btn, i) => btn.classList.toggle("active", i === index));
  document
    .querySelectorAll("#about-modal .tab-content")
    .forEach((c, i) => c.classList.toggle("active", i === index));
}
function switchStartTab(index) {
  document
    .querySelectorAll(".start-tab")
    .forEach((t, i) => t.classList.toggle("active", i === index));
  document
    .querySelectorAll(".start-content")
    .forEach((c, i) => c.classList.toggle("active", i === index));
}

let audioCtx = null;
function initAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  } catch (_) {
    audioCtx = null;
  }
}
function playSound(type) {
  if (!audioCtx || isMuted) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  if (type === "pop") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.1);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === "feed") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.15);
    osc.frequency.exponentialRampToValueAtTime(400, now + 0.3);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (type === "water") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.1);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === "success") {
    osc.type = "square";
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.1);
    osc.frequency.setValueAtTime(783.99, now + 0.2);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    osc.start(now);
    osc.stop(now + 0.4);
  } else if (type === "error") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(100, now + 0.2);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === "buzz") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.linearRampToValueAtTime(150, now + 0.1);
    osc.frequency.linearRampToValueAtTime(120, now + 0.2);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.linearRampToValueAtTime(0.01, now + 0.2);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === "coin") {
    osc.type = "square";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1320, now + 0.08);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === "chop") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.08);
  } else if (type === "rain") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.38);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.42);
    osc.start(now);
    osc.stop(now + 0.42);
  }
}

function isHighContrastMode() {
  return Boolean(window.KimunA11y && window.KimunA11y.isHighContrast());
}
function getTextColor() {
  if (isHighContrastMode()) return "#ffffff";
  return isLightTheme ? "#1e1e2e" : "#ffffff";
}
function getPanelBg() {
  if (isHighContrastMode()) return "#000000";
  return isLightTheme ? "#ffffff" : "#2b2b3d";
}
function getPanelStroke() {
  if (isHighContrastMode()) return "#ffe600";
  return isLightTheme ? "#d1d1e0" : "#7ec850";
}
function rrect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function texto(t, x, y, size, color, align = "left", weight = "800") {
  const hc = isHighContrastMode();
  let safeWeight = hc ? "700" : weight === "900" || weight === "800" ? "700" : weight;
  ctx.font = `${safeWeight} ${size}px "Outfit", "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI", Arial, sans-serif`;
  ctx.fillStyle = hc ? window.KimunA11y.resolveCanvasTextColor(color) : color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  const sx = Math.round(x * canvasScaleX) / canvasScaleX;
  const sy = Math.round(y * canvasScaleY) / canvasScaleY;
  ctx.fillText(t, sx, sy);
}
// ── SPRITES VECTORIALES BLOCKY ESTILO ROBLOX (reemplazan los emojis en el tablero) ──
function _rbBox(x, y, w, h, r, fill, stroke = "#1e293b", lw = 1.9) {
  ctx.fillStyle = fill;
  rrect(x, y, w, h, r);
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function drawRobloxSprite(ch, x, y, size) {
  const FLOWER_COLORS = {
    "🌻": { p: "#facc15", c: "#78350f" },
    "🌸": { p: "#f472b6", c: "#fde047" },
    "🌼": { p: "#ffffff", c: "#f59e0b" },
    "🌺": { p: "#fb7185", c: "#fde047" },
    "🌷": { p: "#f43f5e", c: "#fda4af" },
    "🌹": { p: "#e11d48", c: "#9f1239" },
    "🪷": { p: "#f9a8d4", c: "#fde047" },
  };

  ctx.save();
  ctx.translate(x, y);
  const sc = size / 32;
  ctx.scale(sc, sc);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  let drawn = true;

  if (FLOWER_COLORS[ch]) {
    const fc = FLOWER_COLORS[ch];
    _rbBox(-2.5, 2, 5, 13, 2, "#22c55e");
    _rbBox(-9, 6, 7, 4.5, 2, "#4ade80");
    // Pétalos blocky
    _rbBox(-11, -11, 9, 9, 3, fc.p);
    _rbBox(2, -11, 9, 9, 3, fc.p);
    _rbBox(-11, -2, 9, 9, 3, fc.p);
    _rbBox(2, -2, 9, 9, 3, fc.p);
    _rbBox(-5, -7, 10, 10, 3, fc.c);
  } else {
    switch (ch) {
      // ── ANIMALES DEL CORRAL ──
      case "🐔":
        _rbBox(-10, -2, 20, 13, 4, "#ffffff");
        _rbBox(-8, -12, 13, 12, 4, "#ffffff");
        _rbBox(-6, -16, 4, 5, 1.5, "#ef4444");
        _rbBox(-2, -17, 4, 6, 1.5, "#ef4444");
        _rbBox(4, -7, 6, 4.5, 1.5, "#f59e0b");
        _rbBox(3, -3, 3.5, 4, 1.5, "#ef4444");
        _rbBox(-7, 1, 9, 7, 2.5, "#e2e8f0");
        _rbBox(-6, 11, 3.5, 4, 1, "#f59e0b");
        _rbBox(2.5, 11, 3.5, 4, 1, "#f59e0b");
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(0.5, -8.5, 2.6, 2.6);
        break;

      case "🦙":
        _rbBox(-10, 0, 20, 11, 3.5, "#fef3c7");
        _rbBox(-9, 10, 4, 5, 1.5, "#d97706");
        _rbBox(5, 10, 4, 5, 1.5, "#d97706");
        _rbBox(-10, -11, 8, 13, 3, "#fef3c7");
        _rbBox(-12, -14, 12, 9, 3, "#fde68a");
        _rbBox(-10, -19, 3.5, 6, 1.5, "#f59e0b");
        _rbBox(-4.5, -19, 3.5, 6, 1.5, "#f59e0b");
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-9.5, -11.5, 2.4, 2.4);
        break;

      case "🐑":
        _rbBox(-12, -5, 24, 16, 5, "#ffffff");
        _rbBox(-8, -9, 16, 8, 4, "#f8fafc");
        _rbBox(-9, 10, 4, 5, 1.5, "#334155");
        _rbBox(5, 10, 4, 5, 1.5, "#334155");
        _rbBox(-14, -7, 11, 11, 3.5, "#475569");
        _rbBox(-16, -6, 4, 4, 1.5, "#334155");
        _rbBox(-13, -10, 9, 4.5, 2, "#ffffff");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-11.5, -3.5, 2.5, 2.5);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-11.5, -3, 1.4, 1.4);
        break;

      case "🐰":
        _rbBox(-8, -18, 5.5, 11, 2.5, "#f8fafc");
        _rbBox(2.5, -18, 5.5, 11, 2.5, "#f8fafc");
        ctx.fillStyle = "#f9a8d4";
        ctx.fillRect(-6.5, -16, 2.5, 7);
        ctx.fillRect(4, -16, 2.5, 7);
        _rbBox(-11, -8, 22, 19, 6, "#ffffff");
        _rbBox(-2.5, 2, 5, 3.5, 1.5, "#f472b6", "#be185d", 1.3);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-6.5, -2.5, 2.8, 2.8);
        ctx.fillRect(3.7, -2.5, 2.8, 2.8);
        break;

      // ── FAUNA AUTÓCTONA DE SAN LUIS ──
      case "🦌":
        _rbBox(-9, 0, 19, 10, 3.5, "#b45309");
        _rbBox(-7, 9, 3.5, 6, 1.2, "#78350f");
        _rbBox(4.5, 9, 3.5, 6, 1.2, "#78350f");
        _rbBox(-11, -11, 10, 12, 3.5, "#d97706");
        _rbBox(-11, -17, 3, 7, 1, "#78350f");
        _rbBox(-5, -17, 3, 7, 1, "#78350f");
        _rbBox(-13, -16, 4, 2.5, 1, "#78350f");
        _rbBox(9, 0, 4, 4, 2, "#ffffff");
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-8.5, -8.5, 2.2, 2.2);
        break;

      case "🦊":
        _rbBox(-9, 1, 18, 10, 3.5, "#ea580c");
        _rbBox(7, -2, 8, 7, 3, "#f97316");
        _rbBox(12, -2, 3.5, 4, 1.5, "#ffffff");
        _rbBox(-11, -11, 15, 13, 4, "#f97316");
        _rbBox(-11, -16, 5, 6, 1.5, "#ea580c");
        _rbBox(-1, -16, 5, 6, 1.5, "#ea580c");
        _rbBox(-10, -3, 13, 5, 2, "#ffffff", null);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-8, -7, 2.3, 2.3);
        ctx.fillRect(-1.5, -7, 2.3, 2.3);
        ctx.fillRect(-5, -2.5, 2.8, 2.2);
        break;

      case "🦉":
        _rbBox(-10, -11, 20, 23, 5, "#8d5524");
        _rbBox(-7, -2, 14, 12, 3.5, "#fef3c7", "#78350f", 1.3);
        _rbBox(-9, -9, 8.5, 8.5, 3, "#fde047");
        _rbBox(0.5, -9, 8.5, 8.5, 3, "#fde047");
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-6, -6, 3, 3);
        ctx.fillRect(3, -6, 3, 3);
        _rbBox(-2.5, -2, 5, 4.5, 1.5, "#f59e0b");
        break;

      case "🐢":
        _rbBox(-10, -5, 20, 14, 5, "#15803d");
        _rbBox(-6, -2, 12, 8, 2.5, "#4ade80", "#14532d", 1.4);
        _rbBox(-15, 1, 7, 7, 2.5, "#86efac");
        _rbBox(-8, 8, 4.5, 4.5, 1.5, "#4ade80");
        _rbBox(4, 8, 4.5, 4.5, 1.5, "#4ade80");
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-13.5, 3, 2, 2);
        break;

      // ── PECES Y AGUA (colores nativos por especie, sin ctx.filter para 60 FPS fluidos) ──
      case "🐟":
      case "fish_pejerrey":
      case "fish_trucha":
      case "fish_carpa": {
        const bodyCol =
          ch === "fish_trucha"
            ? "#34d399"
            : ch === "fish_carpa"
              ? "#fb923c"
              : "#38bdf8";
        const finCol =
          ch === "fish_trucha"
            ? "#059669"
            : ch === "fish_carpa"
              ? "#ea580c"
              : "#0284c7";
        _rbBox(7, -6, 7, 12, 2.5, finCol);
        _rbBox(-12, -8, 22, 16, 5, bodyCol);
        _rbBox(-4, -12, 9, 5, 2, finCol);
        if (ch === "fish_trucha") {
          ctx.fillStyle = "#f472b6";
          rrect(-5, -1.5, 11, 3.2, 1.5);
          ctx.fill();
        }
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        rrect(-9, -6, 15, 4, 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-9, -3.5, 4.5, 4.5);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-8.5, -2.5, 2.4, 2.4);
        break;
      }

      case "🫧":
        _rbBox(-8, -8, 12, 12, 5, "rgba(224,242,254,0.75)", "#0284c7", 1.5);
        _rbBox(3, 1, 7, 7, 3.5, "rgba(224,242,254,0.8)", "#0284c7", 1.3);
        break;

      // ── POLINIZADORES ──
      case "🐝":
        _rbBox(-8, -14, 8, 7, 3, "rgba(224,242,254,0.92)", "#0284c7", 1.5);
        _rbBox(1, -14, 8, 7, 3, "rgba(224,242,254,0.92)", "#0284c7", 1.5);
        _rbBox(-12, -7, 24, 17, 5, "#facc15");
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-3, -6, 4, 15);
        ctx.fillRect(4, -6, 4, 15);
        ctx.fillRect(-9, -1.5, 2.6, 2.6);
        break;

      case "🦋":
        _rbBox(-14, -11, 12, 11, 4, "#38bdf8");
        _rbBox(2, -11, 12, 11, 4, "#38bdf8");
        _rbBox(-12, 0, 10, 10, 3.5, "#a855f7");
        _rbBox(2, 0, 10, 10, 3.5, "#a855f7");
        _rbBox(-2.5, -9, 5, 19, 2.5, "#1e293b");
        break;

      case "🪲":
        _rbBox(-10, -7, 20, 18, 6, "#10b981");
        _rbBox(-7, -12, 14, 7, 3, "#065f46");
        ctx.strokeStyle = "#064e3b";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(0, 10);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        rrect(-7, -4, 4, 9, 2);
        ctx.fill();
        break;

      // ── PLANTAS Y CULTIVOS ──
      case "🌱":
        _rbBox(-2, 0, 4, 12, 1.5, "#16a34a");
        _rbBox(-11, -8, 10, 8, 3.5, "#4ade80");
        _rbBox(1, -10, 10, 8, 3.5, "#22c55e");
        break;

      case "🌿":
        _rbBox(-2, -6, 4, 18, 1.5, "#15803d");
        _rbBox(-12, -10, 10, 7, 3, "#4ade80");
        _rbBox(2, -8, 10, 7, 3, "#22c55e");
        _rbBox(-11, 0, 9, 7, 3, "#22c55e");
        _rbBox(2, 2, 9, 7, 3, "#4ade80");
        break;

      case "🍄":
        _rbBox(-4.5, 1, 9, 11, 2.5, "#fef3c7");
        _rbBox(-12, -10, 24, 13, 5, "#ef4444");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-7, -7, 4, 4);
        ctx.fillRect(3, -5, 4, 4);
        break;

      case "🍎":
        _rbBox(-2, -15, 4, 6, 1.5, "#78350f");
        _rbBox(1, -15, 8, 5, 2, "#22c55e");
        _rbBox(-11, -9, 22, 21, 6, "#ef4444");
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        rrect(-8, -6, 5, 7, 2);
        ctx.fill();
        break;

      case "🍓":
        _rbBox(-9, -12, 18, 6, 2.5, "#22c55e");
        _rbBox(-10, -7, 20, 19, 6, "#f43f5e");
        ctx.fillStyle = "#fde047";
        ctx.fillRect(-5, -2, 2.4, 2.4);
        ctx.fillRect(3, -1, 2.4, 2.4);
        ctx.fillRect(-1, 5, 2.4, 2.4);
        break;

      case "🍇":
        _rbBox(-2, -15, 4, 6, 1.5, "#16a34a");
        [[-7, -9], [0, -9], [7, -9], [-4, -2], [3, -2], [-1, 5]].forEach(([gx, gy]) => {
          _rbBox(gx - 4, gy - 4, 8.5, 8.5, 3, "#9333ea");
        });
        break;

      case "🍉":
        _rbBox(-12, -7, 24, 18, 5, "#16a34a");
        _rbBox(-9, -4, 18, 12, 3.5, "#f43f5e", "#14532d", 1.5);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-4, 0, 2.2, 3);
        ctx.fillRect(2, 1, 2.2, 3);
        break;

      case "🥕":
        _rbBox(-7, -15, 14, 7, 2.5, "#22c55e");
        _rbBox(-8, -8, 16, 10, 3.5, "#f97316");
        _rbBox(-6, 1, 12, 11, 3.5, "#ea580c");
        break;

      case "🫑":
        _rbBox(-2.5, -14, 5, 6, 1.5, "#15803d");
        _rbBox(-11, -9, 22, 21, 6, "#22c55e");
        ctx.fillStyle = "rgba(255,255,255,0.38)";
        rrect(-7, -6, 4.5, 10, 2);
        ctx.fill();
        break;

      case "🥦":
        _rbBox(-5, 0, 10, 12, 3, "#86efac");
        _rbBox(-12, -11, 12, 12, 4, "#16a34a");
        _rbBox(0, -11, 12, 12, 4, "#22c55e");
        _rbBox(-6, -14, 12, 10, 4, "#4ade80");
        break;

      case "🍠":
        _rbBox(-12, -7, 24, 15, 6, "#9d174d");
        _rbBox(-7, -4, 14, 9, 3, "#fb923c", "#7c2d12", 1.3);
        break;

      case "🌽":
        _rbBox(-7, -12, 14, 23, 5, "#facc15");
        _rbBox(-11, 1, 8, 11, 3, "#22c55e");
        _rbBox(3, 1, 8, 11, 3, "#22c55e");
        break;

      case "🌾":
        _rbBox(-2, -2, 4, 15, 1.5, "#ca8a04");
        _rbBox(-8, -12, 7, 9, 2.5, "#facc15");
        _rbBox(1, -14, 7, 9, 2.5, "#eab308");
        _rbBox(-8, -4, 7, 8, 2.5, "#eab308");
        _rbBox(1, -5, 7, 8, 2.5, "#facc15");
        break;

      // ── GRANJA, CUIDADOS Y LOMBRICES ──
      case "🪱":
        _rbBox(-11, -3, 8, 7, 3, "#f472b6");
        _rbBox(-4, -6, 8, 7, 3, "#fb7185");
        _rbBox(3, -2, 8, 7, 3, "#f472b6");
        break;

      case "💩":
        _rbBox(-11, 2, 22, 9, 4, "#78350f");
        _rbBox(-8, -5, 16, 8, 3.5, "#92400e");
        _rbBox(-4.5, -11, 9, 7, 3, "#a16207");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-5, 4, 3, 3);
        ctx.fillRect(2, 4, 3, 3);
        break;

      case "💧":
        _rbBox(-9, -4, 18, 16, 7, "#38bdf8");
        _rbBox(-5, -12, 10, 10, 4, "#38bdf8");
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        rrect(-5, -3, 4, 7, 2);
        ctx.fill();
        break;

      case "🧼":
        _rbBox(-12, -8, 24, 16, 5, "#f9a8d4");
        _rbBox(-8, -4, 16, 8, 3, "#fbcfe8", "#db2777", 1.3);
        _rbBox(6, -13, 6, 6, 3, "#e0f2fe", "#0284c7", 1.3);
        break;

      case "❤️":
        _rbBox(-11, -9, 11, 11, 4, "#ef4444");
        _rbBox(0, -9, 11, 11, 4, "#ef4444");
        _rbBox(-7, -2, 14, 12, 4, "#ef4444", null);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2;
        rrect(-11, -9, 22, 19, 6);
        ctx.stroke();
        break;

      case "🥚":
        _rbBox(-9, -11, 18, 22, 8, "#fffbeb");
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        rrect(-5, -7, 4, 7, 2);
        ctx.fill();
        break;

      case "✂️":
        _rbBox(-10, -10, 8, 8, 3, "#ef4444");
        _rbBox(-10, 2, 8, 8, 3, "#ef4444");
        _rbBox(-2, -6, 13, 4.5, 2, "#cbd5e1");
        _rbBox(-2, 1.5, 13, 4.5, 2, "#94a3b8");
        break;

      case "🍃":
        _rbBox(-11, -9, 22, 17, 6, "#22c55e");
        ctx.strokeStyle = "#14532d";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, 5);
        ctx.lineTo(8, -5);
        ctx.stroke();
        break;

      // ── RECICLAJE Y CIRCUITO PRODUCTIVO ──
      case "📦":
        _rbBox(-11, -10, 22, 21, 3.5, "#d97706");
        _rbBox(-11, -10, 22, 7, 3, "#f59e0b");
        _rbBox(-3.5, -10, 7, 11, 1.5, "#fef3c7");
        break;

      case "🧴":
        _rbBox(-4, -14, 8, 6, 2, "#0284c7");
        _rbBox(-8, -9, 16, 21, 4, "#38bdf8");
        _rbBox(-5, -3, 10, 9, 2, "#ffffff", "#0369a1", 1.3);
        break;

      case "🫙":
        _rbBox(-8, -13, 16, 5, 2, "#94a3b8");
        _rbBox(-9, -8, 18, 20, 4.5, "#bae6fd");
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        rrect(-6, -5, 4, 12, 2);
        ctx.fill();
        break;

      case "🔋":
        _rbBox(-4, -14, 8, 4, 1.5, "#94a3b8");
        _rbBox(-8, -10, 16, 22, 3.5, "#22c55e");
        _rbBox(-5, -3, 10, 6, 1.5, "#fde047", "#14532d", 1.2);
        break;

      case "📄":
      case "📰":
      case "🗞️":
        _rbBox(-9, -12, 18, 24, 3, "#ffffff");
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(-5, -7, 10, 2.5);
        ctx.fillRect(-5, -2, 10, 2.5);
        ctx.fillRect(-5, 3, 7, 2.5);
        break;

      case "🥤":
        _rbBox(-9, -11, 18, 5, 2, "#f8fafc");
        _rbBox(-7, -6, 14, 18, 3, "#ef4444");
        _rbBox(-1, -15, 3, 6, 1, "#fde047");
        break;

      case "🛍️":
        _rbBox(-6, -13, 12, 7, 3, "transparent", "#1e293b", 2);
        _rbBox(-10, -8, 20, 20, 3.5, "#fb923c");
        break;

      case "🍾":
        _rbBox(-3.5, -14, 7, 8, 2, "#15803d");
        _rbBox(-7, -7, 14, 19, 4, "#22c55e");
        _rbBox(-4.5, -1, 9, 7, 1.5, "#fef3c7", "#14532d", 1.2);
        break;

      case "💡":
        _rbBox(-8, -12, 16, 15, 6, "#fde047");
        _rbBox(-5, 3, 10, 8, 2.5, "#94a3b8");
        break;

      case "📱":
        _rbBox(-8, -12, 16, 24, 3.5, "#334155");
        _rbBox(-6, -9, 12, 16, 2, "#38bdf8", null);
        break;

      case "🧶":
        _rbBox(-11, -10, 22, 21, 9, "#ec4899");
        ctx.strokeStyle = "#fbcfe8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, -4);
        ctx.lineTo(7, 4);
        ctx.moveTo(-7, 4);
        ctx.lineTo(7, -4);
        ctx.stroke();
        break;

      case "🧵":
        _rbBox(-9, -12, 18, 5, 2, "#d97706");
        _rbBox(-9, 7, 18, 5, 2, "#d97706");
        _rbBox(-7, -7, 14, 14, 2, "#3b82f6");
        break;

      case "🧣":
        _rbBox(-11, -9, 22, 10, 3.5, "#ef4444");
        _rbBox(-11, -1, 9, 13, 3, "#dc2626");
        ctx.fillStyle = "#fde047";
        ctx.fillRect(-10, -5, 20, 3);
        break;

      case "🎡":
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.stroke();
        for (let a = 0; a < 4; a++) {
          const ang = (a * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * -11, Math.sin(ang) * -11);
          ctx.lineTo(Math.cos(ang) * 11, Math.sin(ang) * 11);
          ctx.stroke();
        }
        _rbBox(-4, -4, 8, 8, 3, "#f59e0b");
        break;

      case "🍯":
        _rbBox(-8, -12, 16, 5, 2, "#ef4444");
        _rbBox(-10, -7, 20, 19, 5, "#f59e0b");
        _rbBox(-6, -2, 12, 8, 2, "#fffbeb", "#92400e", 1.3);
        break;

      case "🥫":
        _rbBox(-9, -11, 18, 22, 4, "#cbd5e1");
        _rbBox(-9, -5, 18, 11, 2, "#22c55e");
        break;

      case "🥖":
        _rbBox(-12, -7, 24, 15, 6, "#f59e0b");
        ctx.strokeStyle = "#92400e";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -4);
        ctx.lineTo(-2, 2);
        ctx.moveTo(2, -4);
        ctx.lineTo(6, 2);
        ctx.stroke();
        break;

      case "🎨":
        _rbBox(-12, -10, 24, 20, 7, "#fde68a");
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(-7, -5, 4.5, 4.5);
        ctx.fillStyle = "#3b82f6";
        ctx.fillRect(1, -6, 4.5, 4.5);
        ctx.fillStyle = "#22c55e";
        ctx.fillRect(-5, 2, 4.5, 4.5);
        ctx.fillStyle = "#a855f7";
        ctx.fillRect(3, 1, 4.5, 4.5);
        break;

      case "🪙":
        _rbBox(-11, -11, 22, 22, 9, "#facc15", "#78350f", 2);
        _rbBox(-6, -6, 12, 12, 3, "#fde047", "#b45309", 1.5);
        break;

      case "✨":
      case "⭐":
      case "🌟":
        _rbBox(-3.5, -11, 7, 22, 2, "#fde047", "#92400e", 1.5);
        _rbBox(-11, -3.5, 22, 7, 2, "#fde047", "#92400e", 1.5);
        break;

      // ── CARITAS CLÁSICAS ROBLOX (CORRAL) Y TILDE ──
      case "😊":
      case "😐":
      case "😢":
        _rbBox(
          -11,
          -11,
          22,
          22,
          6,
          ch === "😊" ? "#fde047" : ch === "😐" ? "#fed7aa" : "#fca5a5",
        );
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-6, -5, 3, 3.5);
        ctx.fillRect(3, -5, 3, 3.5);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (ch === "😊") {
          ctx.arc(0, 1, 5, 0.12 * Math.PI, 0.88 * Math.PI);
        } else if (ch === "😐") {
          ctx.moveTo(-4.5, 4);
          ctx.lineTo(4.5, 4);
        } else {
          ctx.arc(0, 8, 4.5, 1.15 * Math.PI, 1.85 * Math.PI);
        }
        ctx.stroke();
        break;

      case "✅":
        _rbBox(-11, -11, 22, 22, 5, "#22c55e", "#14532d", 2);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-5.5, 0.5);
        ctx.lineTo(-1, 5);
        ctx.lineTo(6.5, -4.5);
        ctx.stroke();
        break;

      // ── RESIDUOS Y ORGÁNICOS RESTANTES (100% COHERENTES) ──
      case "🍌":
        _rbBox(-10, -8, 9, 16, 4, "#facc15");
        _rbBox(-4, 0, 14, 9, 4, "#fde047");
        _rbBox(-9, -11, 5, 4, 1.5, "#78350f");
        break;

      case "🍞":
        _rbBox(-11, -10, 22, 10, 5, "#d97706");
        _rbBox(-10, -2, 20, 13, 3.5, "#fde68a");
        break;

      case "🍂":
        _rbBox(-10, -9, 20, 17, 6, "#ea580c");
        ctx.strokeStyle = "#7c2d12";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, 5);
        ctx.lineTo(7, -5);
        ctx.stroke();
        break;

      case "🥬":
        _rbBox(-11, -10, 22, 21, 6, "#22c55e");
        _rbBox(-6, -5, 12, 11, 3.5, "#86efac", "#15803d", 1.4);
        break;

      case "📚":
        _rbBox(-11, -10, 22, 7, 2.5, "#ef4444");
        _rbBox(-10, -3, 20, 7, 2.5, "#3b82f6");
        _rbBox(-11, 4, 22, 7, 2.5, "#22c55e");
        break;

      case "✉️":
        _rbBox(-12, -8, 24, 17, 3, "#ffffff");
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-11, -7);
        ctx.lineTo(0, 1.5);
        ctx.lineTo(11, -7);
        ctx.stroke();
        break;

      case "🪥":
        _rbBox(-12, -2, 24, 6, 2.5, "#38bdf8");
        _rbBox(4, -8, 8, 7, 2, "#ffffff");
        break;

      case "🥡":
        _rbBox(-9, -8, 18, 19, 3, "#f8fafc");
        _rbBox(-5, -1, 10, 8, 2, "#ef4444", "#991b1b", 1.3);
        break;

      case "🥛":
        _rbBox(-8, -11, 16, 22, 3.5, "#e0f2fe");
        _rbBox(-6.5, -4, 13, 13, 2, "#ffffff", null);
        break;

      case "🍶":
        _rbBox(-4, -13, 8, 7, 2, "#cbd5e1");
        _rbBox(-8, -7, 16, 19, 4.5, "#f1f5f9");
        break;

      case "🔌":
        _rbBox(-9, -6, 18, 14, 3.5, "#334155");
        _rbBox(-6, -13, 4, 8, 1, "#cbd5e1");
        _rbBox(2, -13, 4, 8, 1, "#cbd5e1");
        break;

      default:
        drawn = false;
    }
  }

  ctx.restore();
  return drawn;
}

// Helper para hornear matrices pixel-art (cada carácter = 1 píxel nítido)
function bakePixelMatrix(rows, palette) {
  const h = rows.length;
  const w = rows[0].length;
  const off = document.createElement("canvas");
  off.width = w;
  off.height = h;
  const octx = off.getContext("2d");
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const col = palette[row[x]];
      if (col) {
        octx.fillStyle = col;
        octx.fillRect(x, y, 1, 1);
      }
    }
  }
  return off;
}

// Caché de peces clásicos (emoji 🐟 tintado una sola vez en offscreen para 60 FPS sin ctx.filter por cuadro)
const CLASSIC_FISH_CACHE = Object.create(null);
const CLASSIC_FISH_FILTERS = {
  fish_pejerrey: "none",
  fish_trucha: "hue-rotate(305deg) saturate(1.25)",
  fish_carpa: "hue-rotate(155deg) saturate(1.45)",
};
function getCachedClassicFish(key) {
  if (key in CLASSIC_FISH_CACHE) return CLASSIC_FISH_CACHE[key];
  const flt = CLASSIC_FISH_FILTERS[key];
  if (!flt) return null;
  const off = document.createElement("canvas");
  off.width = 72;
  off.height = 72;
  const offCtx = off.getContext("2d");
  if (flt !== "none") offCtx.filter = flt;
  offCtx.font = `48px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  offCtx.textAlign = "center";
  offCtx.textBaseline = "middle";
  offCtx.fillText("🐟", 36, 38);
  CLASSIC_FISH_CACHE[key] = off;
  return off;
}

// Sprites Pixel Art hechos a mano (18x18 estilo Stardew Valley) para los 4 animales del Corral y la rueca del Telar
const CUSTOM_PIXEL_DEFS = {
  gallina: {
    rows: [
      "......ooo.........",
      ".....orrro........",
      "....orrrrro.......",
      "....ooowwoo.......",
      "...owwwwwwwwo.....",
      "..yowwewwwwwo..oo.",
      ".yyowwwwwwwwwoowwo",
      "..ooorwwwwwwwwwwwo",
      "....oowwwwwwsssswo",
      "....owwwwwwssssswo",
      "....owwwwwsssssswo",
      "....owwwwsssssswo.",
      ".....owwwwwwwwwo..",
      "......ooooooooo...",
      ".......oo...oo....",
      "......yyo..yyo....",
      ".....yyy..yyy.....",
      "..................",
    ],
    pal: {
      o: "#2b1d14",
      w: "#fffdf5",
      s: "#e6dcc8",
      r: "#dc2626",
      y: "#f59e0b",
      e: "#111827",
    },
  },
  oveja: {
    rows: [
      "..................",
      "......oooooooo....",
      "....oowwwwwwwwoo..",
      "...owwwwwwwwwwwwo.",
      "..owwwwwwwwswwwwwo",
      ".oooddwwwwwwwwwwwo",
      "oddddkwwwwwwswwwwo",
      "odekdkwwwwwwwwwwwo",
      "oddddkwwwwwwwwsswo",
      ".ooodowwwwwwsssswo",
      "...oowwwwwsssssswo",
      "....owwwwwssssswo.",
      ".....ooooooooooo..",
      ".....oddo...oddo..",
      ".....oddo...oddo..",
      ".....okko...okko..",
      "......oo.....oo...",
      "..................",
    ],
    pal: {
      o: "#2b1d14",
      w: "#ffffff",
      s: "#e5dec9",
      d: "#4b5563",
      k: "#374151",
      e: "#f8fafc",
    },
  },
  llama: {
    rows: [
      "...oo..oo.........",
      "...obo.obo........",
      "...obo.obo........",
      "..oobbobboo.......",
      ".obbbbbbbo........",
      "obnebbbbbo........",
      "obbkbbbbbo........",
      ".ooobbbbo.........",
      "....obbbo.........",
      "....obbbboooooo...",
      "....obbbrryyrbbo..",
      "....obbbrryyrbbbo.",
      "....obbbttggtbboo.",
      "....obbbbbbbbbbo..",
      ".....oooooooooo...",
      ".....obbo..obbo...",
      ".....obbo..obbo...",
      ".....okko..okko...",
    ],
    pal: {
      o: "#2b1d14",
      b: "#f3d5a5",
      n: "#fff3dc",
      k: "#6b4423",
      e: "#111827",
      r: "#dc2626",
      y: "#facc15",
      t: "#0284c7",
      g: "#16a34a",
    },
  },
  conejo: {
    rows: [
      "....oo....oo......",
      "...oggo..oggo.....",
      "...ogpo..ogpo.....",
      "...ogpo..ogpo.....",
      "...ogpo..ogpo.....",
      "....oggooggo......",
      "...oggggggggo.....",
      "..oggggggggggo....",
      "..oggeggggeggo....",
      "..oggggpgggggo....",
      "...oggggggggo.....",
      "..oggggggggggo..oo",
      ".oggggwwwwggggoowo",
      ".ogggwwwwwwgggoowo",
      ".ogggwwwwwwggggoo.",
      "..oggggggggggggo..",
      "...ooffoooooffo...",
      "....ooo....ooo....",
    ],
    pal: {
      o: "#2b1d14",
      g: "#d6d3d1",
      w: "#ffffff",
      p: "#f472b6",
      e: "#111827",
      f: "#a8a29e",
    },
  },
  timon: {
    rows: [
      "........oo........",
      "........om........",
      "..oo..ooomoo..oo..",
      "..omoowmwwmwoomo..",
      "...oomwwoowwmoo...",
      "...omwo.om.owmo...",
      "..omwo..om..owmo..",
      "..omw...om...wmo..",
      "oomwmmmmggmmmmwmoo",
      "oomwmmmmggmmmmwmoo",
      "..omw...om...wmo..",
      "..omwo..om..owmo..",
      "...omwo.om.owmo...",
      "...oomwwoowwmoo...",
      "..omoowmwwmwoomo..",
      "..oo..ooomoo..oo..",
      "........om........",
      "........oo........",
    ],
    pal: {
      o: "#2b1d14",
      m: "#8d5524",
      w: "#c68642",
      g: "#facc15",
    },
  },
  abeja: {
    rows: [
      "..................",
      "..................",
      "......ooo..ooo....",
      ".....ocwcoocwco...",
      ".....ocwwccwwco...",
      "...o..ooccccoo....",
      "..o.o.oooooooo....",
      "...ooyyyoyyoyyo...",
      "..oyeyyyoyyoyyyo..",
      "..oyyyyyoyyoyyyoo.",
      "..oyyyyyoyyoyyyo..",
      "...ooyyyoyyoyyo...",
      ".....ooooooooo....",
      "......o..o..o.....",
      "..................",
      "..................",
      "..................",
      "..................",
    ],
    pal: {
      o: "#2b1d14",
      y: "#facc15",
      c: "#bae6fd",
      w: "#ffffff",
      e: "#111827",
    },
  },
  mariposa: {
    rows: [
      "..................",
      ".....o......o.....",
      "......o....o......",
      "..oooo.o..o.oooo..",
      ".obbbboooooobbbbo.",
      "obcwbbboooobbbwcbo",
      "obbcccboooobcccbbo",
      "obbbccboooobccbbbo",
      ".oobbbboooobbbboo.",
      "..oobboooooobboo..",
      "..obbbboooobbbbo..",
      "..obcwboooobwcbo..",
      "...obbboooobbbo...",
      "....oooo..oooo....",
      "..................",
      "..................",
      "..................",
      "..................",
    ],
    pal: {
      o: "#1e293b",
      b: "#2563eb",
      c: "#38bdf8",
      w: "#ffffff",
    },
  },
  escarabajo: {
    rows: [
      "..................",
      ".....o......o.....",
      "......o....o......",
      "......oooooo......",
      ".....oddddddo.....",
      "...o.ooddddoo.o...",
      "....oooooooooo....",
      "...ogglloollggo...",
      "..oogllgoollgloo..",
      ".o.oggggoolgggg.o.",
      "...oggggooodggo...",
      "...oggggooodggo...",
      "..ooggggooodggoo..",
      ".o..ogggoodggo..o.",
      ".....oogoodgo.....",
      "......oooooo......",
      "..................",
      "..................",
    ],
    pal: {
      o: "#14261c",
      d: "#14532d",
      g: "#16a34a",
      l: "#86efac",
    },
  },
  venado: {
    rows: [
      "..o.o....o.o......",
      "...o..oo..o.......",
      "....o.oo.o........",
      "...oooooooo.......",
      "..obebbbbbo.......",
      ".onbbbbbbbo.......",
      "..ooobbbbo........",
      ".....obbbo........",
      ".....obbbbooooo...",
      ".....obbbblbwbbbo.",
      ".....obbbbbbbbbwwo",
      ".....obbbbbbwbbo..",
      ".....oowwwwwwoo...",
      "......obbo..obbo..",
      "......obbo..obbo..",
      "......obbo..obbo..",
      "......okko..okko..",
      "..................",
    ],
    pal: {
      o: "#2b1d14",
      b: "#c68642",
      l: "#e0a96d",
      w: "#fff7ed",
      n: "#3b2314",
      e: "#111827",
      k: "#4a2810",
    },
  },
  zorro: {
    rows: [
      "..................",
      "..oo....oo........",
      "..ofo..ofo........",
      "..offooffo........",
      "..offffffo........",
      ".offeffefo........",
      ".owwfnfwwfo.......",
      "..oowwwwo.....ooo.",
      "....owwwo....owwwo",
      "....owwffooooowwfo",
      "....owwfffffffffo.",
      "....offffffffffo..",
      ".....offffffffo...",
      ".....ooooooooo....",
      ".....okko..okko...",
      ".....okko..okko...",
      "......oo....oo....",
      "..................",
    ],
    pal: {
      o: "#2b1d14",
      f: "#ea580c",
      w: "#fff7ed",
      n: "#111827",
      e: "#111827",
      k: "#3b2314",
    },
  },
  lechuza: {
    rows: [
      "..................",
      "...oo........oo...",
      "..ommooooooooomo..",
      "..ommmmmmmmmmmmo..",
      "..omyyymmmmyyymo..",
      "..omyeymbbmyeymo..",
      "..omyyymbbmyyymo..",
      "..ommmmmmmmmmmmo..",
      ".odmmmmccccmmmmdo.",
      ".odmmmcmccmcmmmdo.",
      ".odmmmccccccmmmdo.",
      ".odmmmcmccmcmmmdo.",
      "..odmmccccccmmdo..",
      "...oodmmmmmmddo...",
      ".....ooooooooo....",
      ".....oyyo.oyyo....",
      "......oo...oo.....",
      "..................",
    ],
    pal: {
      o: "#2b1d14",
      m: "#9a6434",
      d: "#6d4122",
      c: "#f5e6c8",
      y: "#facc15",
      b: "#f97316",
      e: "#111827",
    },
  },
  tortuga: {
    rows: [
      "..................",
      "..................",
      "..................",
      "..................",
      ".......ooooooo....",
      ".....ooddkkkddoo..",
      "....odkyydkkyyddo.",
      "...odkkyddkkkydddo",
      ".oooooddddddddddoo",
      "ogllgookdkkkdkddoo",
      "ogeglgoodddddddddo",
      "ogllggocccccccccoo",
      ".oooggooooooooooo.",
      "....ooogggo..oggo.",
      "......ogggo..oggo.",
      ".......ooo....oo..",
      "..................",
      "..................",
    ],
    pal: {
      o: "#1f291c",
      d: "#4b6b2b",
      k: "#6b8e3a",
      y: "#d4a836",
      c: "#e9d5a1",
      g: "#52a842",
      l: "#86d964",
      e: "#111827",
    },
  },
  comadreja: {
    rows: [
      "..................",
      "..................",
      "..................",
      "..................",
      "....oo..oo........",
      "...owdoodwo.......",
      "...oowwwwwo.......",
      "..owwdewwwooooo...",
      ".owwwdwwwwgggggoo.",
      "powwwwwwwgwgggddoo",
      ".ooowwwwggwggggddo",
      "....ooogggggggddoo",
      "......ogggdddggopp",
      "......oddo..oddopp",
      "......oddo..oddo..",
      ".......oo....oo...",
      "..................",
      "..................",
    ],
    pal: {
      o: "#2b1d14",
      w: "#f8fafc",
      g: "#94a3b8",
      d: "#475569",
      e: "#111827",
      p: "#f472b6",
    },
  },
  condor: {
    rows: [
      "..................",
      ".......oooo.......",
      ".....ookkkkoo.....",
      "....okkkkkkkko....",
      "...okkkwwwwkkko...",
      "..okkkwwwwwwkkko..",
      ".okkkkwwwwwwkkkko.",
      ".ooookkkkkkkkkooo.",
      "..ookkwwkkwwkkoo..",
      ".ooodwwwwkkkkddoo.",
      "okgdwwwkkkkkkkkkko",
      "ooodwwwkkkkkkkkkko",
      "..oowwkkkkkkkkko..",
      "...ooookkkkkkoo...",
      ".....okkkkkko.....",
      "....okkk..kkko....",
      "....ooo....ooo....",
      "..................",
    ],
    pal: {
      o: "#111827",
      k: "#1f2937",
      d: "#374151",
      w: "#f8fafc",
      g: "#d97706",
    },
  },
  puma: {
    rows: [
      "..................",
      "..................",
      "..................",
      "..................",
      "..oo..oo..........",
      "..oboobo..........",
      ".obbbbbbbo........",
      "obebbbbbbo........",
      "onccbbbbbboooo....",
      ".ooobbbbbbbbbbo.oo",
      "....obbbbbbbbbbook",
      "....obbbbbbbccbbko",
      "....ooocccccccboo.",
      ".....obbo...obbo..",
      ".....obbo...obbo..",
      ".....obbo...obbo..",
      ".....okko...okko..",
      "......oo.....oo...",
    ],
    pal: {
      o: "#2b1d14",
      b: "#d49b57",
      c: "#f7e8cc",
      k: "#4a2e19",
      n: "#3b2314",
      e: "#111827",
    },
  },
};
const CUSTOM_PIXEL_MAP = {
  "🐔": "gallina",
  "🐓": "gallina",
  "🐑": "oveja",
  "🦙": "llama",
  "🐰": "conejo",
  "🐇": "conejo",
  "☸️": "timon",
  "🐝": "abeja",
  "🦋": "mariposa",
  "🪲": "escarabajo",
  "🦌": "venado",
  "🦊": "zorro",
  "🦉": "lechuza",
  "🐢": "tortuga",
  "🦡": "comadreja",
  "🦅": "condor",
  "🐆": "puma",
};

// Caché de sprites Pixel Art 16-bit (22x22 px: silueta detallada + paleta plana vibrante + contorno 1px externo estilo Stardew)
const SPRITE_CACHE = Object.create(null);
const PIXEL_BAKE_PX = 22;
const PIXEL_FONT_PX = 17;

function getCachedPixelSprite(ch) {
  if (ch in SPRITE_CACHE) return SPRITE_CACHE[ch];
  if (ch in CUSTOM_PIXEL_MAP) {
    const def = CUSTOM_PIXEL_DEFS[CUSTOM_PIXEL_MAP[ch]];
    const bmp = bakePixelMatrix(def.rows, def.pal);
    SPRITE_CACHE[ch] = bmp;
    return bmp;
  }
  const off = document.createElement("canvas");
  off.width = PIXEL_BAKE_PX;
  off.height = PIXEL_BAKE_PX;
  const offCtx = off.getContext("2d", { willReadFrequently: true });
  const isFish = ch in CLASSIC_FISH_FILTERS;
  const flt = isFish ? CLASSIC_FISH_FILTERS[ch] : "none";
  const drawCh = isFish ? "🐟" : ch;
  offCtx.filter =
    flt !== "none"
      ? `${flt} saturate(1.22) contrast(1.12)`
      : "saturate(1.22) contrast(1.12)";
  offCtx.fillStyle = "#000";
  offCtx.font = `${PIXEL_FONT_PX}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  offCtx.textAlign = "center";
  offCtx.textBaseline = "middle";
  offCtx.fillText(drawCh, PIXEL_BAKE_PX / 2, PIXEL_BAKE_PX / 2 + 0.5);
  offCtx.filter = "none";

  // Post-proceso Pixel Art 16-bit: alpha duro + paleta plana de 6 niveles + contorno 1px EXTERNO (#2b1d14)
  const img = offCtx.getImageData(0, 0, PIXEL_BAKE_PX, PIXEL_BAKE_PX);
  const d = img.data;
  const Wp = PIXEL_BAKE_PX;
  const solid = new Uint8Array(Wp * Wp);
  let hasPixels = false;
  for (let i = 0; i < Wp * Wp; i++) {
    const idx = i * 4;
    if (d[idx + 3] >= 110) {
      solid[i] = 1;
      hasPixels = true;
      d[idx] = Math.min(255, Math.round(d[idx] / 48) * 48);
      d[idx + 1] = Math.min(255, Math.round(d[idx + 1] / 48) * 48);
      d[idx + 2] = Math.min(255, Math.round(d[idx + 2] / 48) * 48);
      d[idx + 3] = 255;
    } else {
      d[idx + 3] = 0;
    }
  }
  if (!hasPixels) {
    return false;
  }
  // Contorno externo 1px marrón oscuro (no pisa el interior del sprite, da look pixel-art auténtico)
  for (let y = 0; y < Wp; y++) {
    for (let x = 0; x < Wp; x++) {
      const i = y * Wp + x;
      if (solid[i]) continue;
      const touches =
        (x > 0 && solid[i - 1]) ||
        (x < Wp - 1 && solid[i + 1]) ||
        (y > 0 && solid[i - Wp]) ||
        (y < Wp - 1 && solid[i + Wp]);
      if (touches) {
        const idx = i * 4;
        d[idx] = 43;
        d[idx + 1] = 29;
        d[idx + 2] = 20;
        d[idx + 3] = 255;
      }
    }
  }
  offCtx.putImageData(img, 0, 0);
  SPRITE_CACHE[ch] = off;
  return off;
}

function emoji(ch, x, y, size) {
  if (pixelSkin) {
    const cached = getCachedPixelSprite(ch);
    if (cached) {
      const drawDim =
        ch in CUSTOM_PIXEL_MAP
          ? Math.round(size * 1.12)
          : Math.round(size * (PIXEL_BAKE_PX / PIXEL_FONT_PX));
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        cached,
        Math.round(x - drawDim / 2),
        Math.round(y - drawDim / 2),
        drawDim,
        drawDim,
      );
      ctx.restore();
      return;
    }
  } else if (ch in CLASSIC_FISH_FILTERS) {
    const cf = getCachedClassicFish(ch);
    if (cf) {
      const drawDim = size * (72 / 48);
      ctx.drawImage(cf, x - drawDim / 2, y - drawDim / 2, drawDim, drawDim);
      return;
    }
  }
  const drawCh = ch in CLASSIC_FISH_FILTERS ? "🐟" : ch;
  ctx.save();
  ctx.fillStyle = "#000";
  ctx.font = `${size}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const sx = Math.round(x * canvasScaleX) / canvasScaleX;
  const sy = Math.round(y * canvasScaleY) / canvasScaleY;
  ctx.fillText(drawCh, sx, sy);
  ctx.restore();
}
function barra(x, y, w, h, val, color) {
  const v = Math.max(0, Math.min(1, val));
  const rad = Math.min(h / 2, 6);
  if (isHighContrastMode()) {
    ctx.fillStyle = "#111111";
    rrect(x, y, w, h, rad);
    ctx.fill();
    if (v > 0.01) {
      const fw = Math.max(h * 0.8, w * v);
      ctx.fillStyle = color;
      rrect(x, y, fw, h, rad);
      ctx.fill();
    }
    ctx.strokeStyle = "#ffe600";
    ctx.lineWidth = 2;
    rrect(x, y, w, h, rad);
    ctx.stroke();
    return;
  }
  if (!pixelSkin) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
    rrect(x, y, w, h, rad);
    ctx.fill();
    if (v > 0.01) {
      const fw = Math.max(h * 0.8, w * v);
      ctx.fillStyle = color;
      rrect(x, y, fw, h, rad);
      ctx.fill();
    }
    return;
  }
  // Barra pixel-art estilo RPG / Stardew Valley
  const px = Math.round(x), py = Math.round(y), pw = Math.round(w), ph = Math.round(h);
  ctx.fillStyle = "#3b2314";
  ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);
  ctx.fillStyle = "#1f140d";
  ctx.fillRect(px, py, pw, ph);
  if (v > 0.01) {
    const fw = Math.max(4, Math.round(pw * v));
    ctx.fillStyle = color;
    ctx.fillRect(px, py, fw, ph);
    // Franja superior iluminada de 2px
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    ctx.fillRect(px, py, fw, Math.max(2, Math.floor(ph * 0.32)));
    // Franja inferior sombreada de 2px
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(px, py + ph - 2, fw, 2);
  }
}

// ── HELPERS GRÁFICOS (SE ADAPTAN A SKIN CLÁSICO O PIXEL ART) ──
function robloxCard(x, y, w, h, r, fill, border = "#5c3314", lip = "rgba(74,40,16,0.35)", depth = 3) {
  if (isHighContrastMode()) {
    ctx.fillStyle = fill === "#fdf5dc" || fill === "#fffbeb" ? "#ffffff" : fill;
    rrect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 3;
    rrect(x, y, w, h, r);
    ctx.stroke();
    return;
  }
  if (!pixelSkin) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.07)";
    rrect(x, y + 2, w, h, r);
    ctx.fill();
    ctx.fillStyle = fill;
    rrect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle =
      border === "#1e293b" || border === "#0f172a" ? "rgba(0, 0, 0, 0.14)" : border;
    ctx.lineWidth = 1.5;
    rrect(x, y, w, h, r);
    ctx.stroke();
    return;
  }
  // Tarjeta pixel-art estilo pergamino/madera Stardew Valley
  const px = Math.round(x), py = Math.round(y), pw = Math.round(w), ph = Math.round(h);
  const pBorder = border === "#1e293b" || border === "#0f172a" ? "#5c3314" : border;
  const pFill = fill === "#ffffff" ? "#fdf5dc" : fill;
  ctx.fillStyle = "rgba(59, 35, 20, 0.32)";
  ctx.fillRect(px + depth, py + depth, pw, ph);
  ctx.fillStyle = pFill;
  ctx.fillRect(px, py, pw, ph);
  // Bisel pixelado claro arriba/izquierda y cálido abajo/derecha
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fillRect(px + 2, py + 2, pw - 4, 2);
  ctx.fillRect(px + 2, py + 2, 2, ph - 4);
  ctx.fillStyle = "rgba(124, 74, 33, 0.18)";
  ctx.fillRect(px + 2, py + ph - 4, pw - 4, 2);
  ctx.strokeStyle = pBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
}

const PIXEL_CLOUD_CACHE = Object.create(null);
function getCachedPixelCloud(variant) {
  if (PIXEL_CLOUD_CACHE[variant]) return PIXEL_CLOUD_CACHE[variant];
  const pal =
    variant === "dirty"
      ? { o: "#2b1d14", w: "#cbd5e1", s: "#94a3b8", d: "#64748b" }
      : variant === "rain"
        ? { o: "#1e3a5f", w: "#e0f2fe", s: "#93c5fd", d: "#60a5fa" }
        : { o: "#334155", w: "#ffffff", s: "#e2e8f0", d: "#cbd5e1" };
  const rows = [
    ".....oooo.......",
    "....owwwwooo....",
    "...owwwwwwwwo...",
    "..owwwwwwwwwwo..",
    ".owwwwwwwwwwwwo.",
    "owwwwwwwwwsssswo",
    "owwsssssssssdddo",
    ".oddddddddddddo.",
    "..oooooooooooo..",
  ];
  PIXEL_CLOUD_CACHE[variant] = bakePixelMatrix(rows, pal);
  return PIXEL_CLOUD_CACHE[variant];
}

function drawBlockyCloud(x, y, scale, isRaining, isDirty) {
  if (isHighContrastMode()) {
    // Nube nítida de alto contraste visible sobre fondo negro del cielo
    const s = Math.max(0.55, scale);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = isDirty ? "#ffe600" : "#ffffff";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-8 * s, 2 * s, 8 * s, 0, Math.PI * 2);
    ctx.arc(0, -3 * s, 10 * s, 0, Math.PI * 2);
    ctx.arc(9 * s, 2 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    if (isRaining) {
      ctx.strokeStyle = "#00f0ff";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-5 * s, 11 * s);
      ctx.lineTo(-7 * s, 16 * s);
      ctx.moveTo(1 * s, 11 * s);
      ctx.lineTo(-1 * s, 16 * s);
      ctx.moveTo(7 * s, 11 * s);
      ctx.lineTo(5 * s, 16 * s);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (!pixelSkin) {
    emoji(isRaining ? "🌧️" : "☁️", x, y - 1, Math.round(30 * scale));
    return;
  }
  const variant = isRaining ? (isDirty ? "dirty" : "rain") : "normal";
  const bmp = getCachedPixelCloud(variant);
  const pxScale = Math.max(2, Math.round(3 * scale));
  const dw = bmp.width * pxScale;
  const dh = bmp.height * pxScale;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp, Math.round(x - dw / 2), Math.round(y - dh / 2), dw, dh);
  ctx.restore();
}

let ROCK_BITMAP = null;
function getCachedPixelRock() {
  if (ROCK_BITMAP) return ROCK_BITMAP;
  const rows = [
    "....oooooo....",
    "..oolllllloo..",
    ".ollmmlllmmmo.",
    ".olmmmmmmdmmo.",
    "oommmmmmmmddoo",
    "ommmmmmmdddddo",
    "ommmgmmddddddo",
    "omggdddddddddo",
    ".oddddddddddo.",
    "..oooooooooo..",
  ];
  ROCK_BITMAP = bakePixelMatrix(rows, {
    o: "#2b1d14",
    l: "#cbd5e1",
    m: "#94a3b8",
    d: "#64748b",
    g: "#4e9e35",
  });
  return ROCK_BITMAP;
}

function drawBlockyRock(x, y, size) {
  if (!pixelSkin) {
    emoji("🪨", x, y, size * 1.15);
    return;
  }
  const bmp = getCachedPixelRock();
  const dw = Math.round(size * 1.32);
  const dh = Math.round(dw * (bmp.height / bmp.width));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp, Math.round(x - dw / 2), Math.round(y - dh / 2), dw, dh);
  ctx.restore();
}

const TREE_CACHE = Object.create(null);
function getCachedPixelTree(key) {
  if (TREE_CACHE[key]) return TREE_CACHE[key];
  let bmp;
  if (key === "quemado") {
    const rows = [
      "..................",
      "..................",
      "..................",
      "..................",
      "..................",
      "..................",
      "..................",
      "..................",
      "..................",
      "..................",
      "..................",
      "......oooooo......",
      ".....ollllllo.....",
      ".....olrrrrlo.....",
      ".....oddddddo.....",
      ".....oddbdddo.....",
      ".....oddbdddo.....",
      "....ooddbdddoo....",
      "....oooooooooo....",
      "....ssssssssss....",
    ];
    bmp = bakePixelMatrix(rows, {
      o: "#1f140d",
      l: "#8c6248",
      r: "#5c3d2e",
      d: "#4a2f22",
      b: "#321f17",
      s: "rgba(30,20,10,0.28)",
    });
  } else if (key === "pine") {
    const rows = [
      "........oo........",
      ".......ollo.......",
      "......ollllo......",
      ".....ollmmllo.....",
      "......omddmo......",
      "....oollmmlloo....",
      "...ollmmmmmmllo...",
      "....ommddddmmo....",
      "...oollmmmmlloo...",
      "..ollmmmmmmmmllo..",
      ".ollmmmmmmddddllo.",
      "..ommddddddddmmo..",
      ".oollmmmmmmmmlloo.",
      "ollmmmmmmmmddddllo",
      "ommmddddddddddddmo",
      ".ooooddddddddoooo.",
      "......ottkko......",
      "......ottkko......",
      ".....oottkkoo.....",
      "...ssssssssssss...",
    ];
    bmp = bakePixelMatrix(rows, {
      o: "#1a2b1c",
      l: "#74d665",
      m: "#2f9e44",
      d: "#18622b",
      t: "#8d5524",
      k: "#5c3314",
      s: "rgba(25,35,15,0.28)",
    });
  } else {
    // Árbol frondoso nativo estilo Stardew Valley
    const rows = [
      ".....oooooooo.....",
      "...oolllllllloo...",
      "..ollhhllllllmlo..",
      ".olhhhllllmmmmllo.",
      ".olhhllllmmmmmmmo.",
      "oollllllmmmmmmddoo",
      "ollllllmmmmmmddddo",
      "olllllmmmmmmdddddo",
      "ollllmmmmmmddddddo",
      "ommmmmmmmmdddddddo",
      ".ommmmmmmdddddddo.",
      ".oommmmddddddddoo.",
      "..oooodddddddooo..",
      "....ootttkkkoo....",
      "......ottkko......",
      "......ottkko......",
      "......ottkko......",
      ".....oottkkoo.....",
      "....oootttkooo....",
      "..ssssssssssssss..",
    ];
    bmp = bakePixelMatrix(rows, {
      o: "#1e2e19",
      h: "#a3e635",
      l: "#65c849",
      m: "#2f9e44",
      d: "#1b6b2c",
      t: "#8d5524",
      k: "#5c3314",
      s: "rgba(25,35,15,0.28)",
    });
  }
  TREE_CACHE[key] = bmp;
  return bmp;
}

function drawBlockyTree(t) {
  const s = (t.size || 56) / 56;
  const x = t.x, y = t.y;
  if (!pixelSkin) {
    // Estilo clásico: sombra suave + emoji del árbol/tocón + fuego clásico
    ctx.fillStyle = "rgba(0, 0, 0, 0.16)";
    ctx.beginPath();
    ctx.ellipse(x, y + 21 * s, 20 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    if (t.estado === "quemado") {
      emoji("🪵", x, y + 8 * s, 32 * s);
      return;
    }
    emoji(t.emoji, x, y, t.size || 56);
    if (t.estado === "fuego") {
      const pulse = 0.4 + 0.3 * Math.sin(state.time * 8);
      ctx.fillStyle = `rgba(255, 87, 34, ${pulse})`;
      ctx.beginPath();
      ctx.arc(x, y - 2, 26, 0, Math.PI * 2);
      ctx.fill();
      emoji("🔥", x, y - 4, 34);
    }
    return;
  }
  const key = t.estado === "quemado" ? "quemado" : (t.emoji === "🌲" ? "pine" : "oak");
  const bmp = getCachedPixelTree(key);
  const dw = Math.round(58 * s);
  const dh = Math.round(64 * s);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp, Math.round(x - dw / 2), Math.round(y - dh * 0.56), dw, dh);
  ctx.restore();

  // Fuego pixel-art animado en bloques de 4x4 px si el árbol está en llamas
  if (t.estado === "fuego") {
    const frame = prefersReducedMotion ? 0 : Math.floor(state.time * 7) % 2;
    const pulse = 0.35 + 0.25 * Math.sin(state.time * 8);
    ctx.fillStyle = `rgba(255, 87, 34, ${pulse})`;
    ctx.fillRect(Math.round(x - 24), Math.round(y - 24), 48, 44);

    const p = 4;
    const fx = Math.round(x - 16);
    const fy = Math.round(y - 16);
    const flameRows = frame === 0
      ? [
          "...oo...",
          "..orro..",
          ".oryyro.",
          "oryyyyro",
          "orywwyro",
          ".orrrro.",
        ]
      : [
          "....oo..",
          "...orro.",
          ".orryyro",
          "oryyyyro",
          "orywwyro",
          ".orrrro.",
        ];
    const fPal = { o: "#7f1d1d", r: "#ef4444", y: "#f97316", w: "#fde047" };
    for (let ry = 0; ry < flameRows.length; ry++) {
      for (let rx = 0; rx < flameRows[ry].length; rx++) {
        const c = fPal[flameRows[ry][rx]];
        if (c) {
          ctx.fillStyle = c;
          ctx.fillRect(fx + rx * p, fy + ry * p, p, p);
        }
      }
    }
  }
}

const ROBLOX_AVATARS = [
  { shirt: "#2563eb", shirtDark: "#1d4ed8", head: "#fde6b0", arms: "#2563eb", hair: "#6b3e1d", pants: "#334155" },
  { shirt: "#dc2626", shirtDark: "#991b1b", head: "#f8cfa0", arms: "#dc2626", hair: "#1e293b", pants: "#3f3f46" },
  { shirt: "#7c3aed", shirtDark: "#5b21b6", head: "#fde6b0", arms: "#7c3aed", hair: "#4c1d95", pants: "#1e3a5f" },
  { shirt: "#0d9488", shirtDark: "#115e59", head: "#f8cfa0", arms: "#0d9488", hair: "#78350f", pants: "#422006" },
  { shirt: "#ea580c", shirtDark: "#9a3412", head: "#fde6b0", arms: "#ea580c", hair: "#451a03", pants: "#334155" },
  { shirt: "#db2777", shirtDark: "#9d174d", head: "#f8cfa0", arms: "#db2777", hair: "#312e81", pants: "#374151" },
];

const PIXEL_AVATAR_CACHE = Object.create(null);
function getCachedPixelAvatar(pal, happy, classicEmoji = "👩") {
  const kind = classicEmoji || "👩";
  const key = `${kind}_${pal.shirt}_${happy ? 1 : 0}`;
  if (PIXEL_AVATAR_CACHE[key]) return PIXEL_AVATAR_CACHE[key];

  // 9 arquetipos diversos (edades, géneros, tonos de piel, pelos, barba, lentes y mujer con hiyab)
  const skinMap = {
    "🧑‍🦰": "#fde6b8",
    "👩": "#f5c99b",
    "🧔": "#d69a68",
    "👦": "#f5c99b",
    "👧": "#e3ae7e",
    "👨‍🦱": "#b8794b",
    "🧕": "#e8b88a",
    "👴": "#f2cba5",
    "👵": "#e8be96",
  };
  const hairMap = {
    "🧑‍🦰": "#d9531e",
    "👩": "#4a2810",
    "🧔": "#2c1b12",
    "👦": "#5c3314",
    "👧": "#2b1d14",
    "👨‍🦱": "#1f140d",
    "🧕": "#0d9488", // color del hiyab
    "👴": "#e2e8f0",
    "👵": "#e2e8f0",
  };
  const hiyabColors = ["#0d9488", "#7c3aed", "#be185d", "#1d4ed8"];
  const hiyabCol = hiyabColors[pal.shirt.charCodeAt(1) % hiyabColors.length];

  let headRows;
  let bodyRows;
  const isChild = kind === "👦" || kind === "👧";

  if (kind === "🧕") {
    // Mujer con hiyab cubriendo cabeza y cuello
    headRows = [
      "...oooooooo...",
      "..ovvvvvvvvo..",
      ".ovvvvvvvvvvo.",
      ".ovvssssssvvo.",
      ".ovvsessesvvo.",
      ".ovvrsmmsrvvo.",
      ".ovvvvvvvvvvo.",
      "..ovvvvvvvvo..",
    ];
  } else if (kind === "👵") {
    // Abuela con rodete blanco arriba y anteojitos
    headRows = [
      ".....oooo.....",
      "....ohhhho....",
      "..oohhhhhhoo..",
      ".ohhhsssshhho.",
      ".ohsgessegsho.",
      ".osrssmmssrso.",
      "..oossssssoo..",
      "....oooooo....",
    ];
  } else if (kind === "👴") {
    // Abuelo con pelo blanco a los costados y bigote blanco
    headRows = [
      "....oooooo....",
      "..oossssssoo..",
      ".ohssssssssho.",
      ".ohssssssssho.",
      ".ohsessssesho.",
      ".osrshhhhsrso.",
      "..oossssssoo..",
      "....oooooo....",
    ];
  } else if (kind === "🧔") {
    // Hombre con barba tupida
    headRows = [
      "....oooooo....",
      "..oohhhhhhoo..",
      ".ohhhhhhhhhho.",
      ".ohhhsssshhho.",
      ".ohsessssesho.",
      ".ohshhhhhshho.",
      "..oohhhhhhoo..",
      "....oooooo....",
    ];
  } else if (kind === "👨‍🦱") {
    // Hombre joven con rulos/afro voluminoso
    headRows = [
      "..oooooooooo..",
      ".ohhhhhhhhhho.",
      "ohhhhhhhhhhhho",
      ".ohhhsssshhho.",
      ".ohsessssesho.",
      ".osrssmmssrso.",
      "..oossssssoo..",
      "....oooooo....",
    ];
  } else if (kind === "👧") {
    // Nena más bajita con dos coletas a los costados
    headRows = [
      "..............",
      "....oooooo....",
      "..oohhhhhhoo..",
      ".ohhhsssshhho.",
      "ohosessssesoho",
      "ohoosrmmsrooho",
      ".ooossssssooo.",
      "....oooooo....",
    ];
  } else if (kind === "👦") {
    // Nene más bajito con flequillo
    headRows = [
      "..............",
      "....oooooo....",
      "..oohhhhhhoo..",
      ".ohhhhhhhhhho.",
      ".ohhhsssshhho.",
      ".ohsessssesho.",
      ".osrssmmssrso.",
      "..oossssssoo..",
    ];
  } else if (kind === "👩") {
    // Mujer joven con pelo largo hasta los hombros
    headRows = [
      "....oooooo....",
      "..oohhhhhhoo..",
      ".ohhhhhhhhhho.",
      ".ohhhsssshhho.",
      ".ohsessssesho.",
      ".ohsrsmmsrsho.",
      ".ohossssssoho.",
      ".oho.oooo.oho.",
    ];
  } else {
    // Persona pelirroja / joven estándar
    headRows = [
      "....oooooo....",
      "..oohhhhhhoo..",
      ".ohhhhhhhhhho.",
      ".ohhhsssshhho.",
      ".ohssssssssho.",
      ".ohsessssesho.",
      ".osrssmmssrso.",
      "..oossssssoo..",
    ];
  }

  // Cuerpo adaptado (vestido/túnica para 🧕, 👩, 👵, 👧; pantalón para el resto; más bajito en niños)
  const hasDress = kind === "🧕" || kind === "👩" || kind === "👵" || kind === "👧";
  if (happy) {
    bodyRows = hasDress
      ? [
          "os.occsscco.so",
          "oa.occcccco.ao",
          ".oocccccccdoo.",
          "..occcccccdo..",
          ".oocccccccdoo.",
          ".occcccccccdo.",
          "...obb..bbo...",
          "...ooo..ooo...",
        ]
      : [
          "os.occsscco.so",
          "oa.occcccco.ao",
          ".oocccccccdoo.",
          "..occcccccdo..",
          "..ooppppppoo..",
          "...opp..ppo...",
          "...obb..bbo...",
          "...ooo..ooo...",
        ];
  } else {
    bodyRows = hasDress
      ? [
          "..ooccssccoo..",
          ".oacccccccdao.",
          ".oacccccccdao.",
          ".osocccccdoso.",
          ".oocccccccdoo.",
          ".occcccccccdo.",
          "...obb..bbo...",
          "...ooo..ooo...",
        ]
      : [
          "..ooccssccoo..",
          ".oacccccccdao.",
          ".oacccccccdao.",
          ".osocccccdoso.",
          "..ooppppppoo..",
          "...opp..ppo...",
          "...obb..bbo...",
          "...ooo..ooo...",
        ];
  }

  // Ajuste de 1 fila menos de piernas en chicos para que se note la diferencia de estatura
  if (isChild) {
    bodyRows = [
      bodyRows[0],
      bodyRows[1],
      bodyRows[3],
      bodyRows[4],
      bodyRows[5],
      bodyRows[6],
      bodyRows[7],
      "..............",
    ];
  }

  const rows = [...headRows, ...bodyRows];
  PIXEL_AVATAR_CACHE[key] = bakePixelMatrix(rows, {
    o: "#2b1d14",
    h: hairMap[kind] || pal.hair,
    v: hiyabCol,
    g: "#475569",
    s: skinMap[kind] || pal.head,
    r: "#f59ca9",
    m: "#a15c45",
    e: "#1f140d",
    c: pal.shirt,
    d: pal.shirtDark,
    a: pal.arms,
    p: pal.pants || "#334155",
    b: "#4a2810",
  });
  return PIXEL_AVATAR_CACHE[key];
}

function drawRobloxAvatar(x, y, pal, happy = false, classicEmoji = "🧑") {
  if (!pixelSkin) {
    emoji(classicEmoji || "🧑", x, y - 2, 36);
    return;
  }
  const p = pal || ROBLOX_AVATARS[0];
  const bmp = getCachedPixelAvatar(p, happy, classicEmoji);
  const scale = 3;
  const dw = bmp.width * scale;
  const dh = bmp.height * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp, Math.round(x - dw / 2), Math.round(y - dh / 2 + 2), dw, dh);
  ctx.restore();
}

const CROPS = [
  { emoji: "🍓", name: "Frutilla", time: 0.35, yield: 1, type: "fruit" },
  { emoji: "🍇", name: "Uvas", time: 1.3, yield: 4, type: "fruit" },
  { emoji: "🍉", name: "Sandía", time: 1.6, yield: 4, type: "fruit" },
  { emoji: "🍎", name: "Manzana", time: 2.0, yield: 5, type: "fruit" },
  { emoji: "🥕", name: "Zanahoria", time: 0.65, yield: 2, type: "veggie" },
  { emoji: "🫑", name: "Pimiento", time: 0.6, yield: 2, type: "veggie" },
  { emoji: "🥦", name: "Brócoli", time: 0.7, yield: 2, type: "veggie" },
  { emoji: "🍠", name: "Batata", time: 0.9, yield: 3, type: "veggie" },  
  { emoji: "🌽", name: "Maíz", time: 1.0, yield: 3, type: "cereal" },
  { emoji: "🌾", name: "Trigo", time: 0.8, yield: 3, type: "cereal" },
  { emoji: "🌿", name: "Hierbas", time: 0.4, yield: 2, type: "forraje" },
];
const SEED_PRICES = {
  Frutilla: 10,
  Uvas: 30,
  Sandía: 38,
  Manzana: 50,
  Zanahoria: 15,
  Pimiento: 15,
  Brócoli: 14,
  Batata: 18,
  Maíz: 22,
  Trigo: 20,
  Hierbas: 12,
};

const MEDAL_FAMILIES = [
  { id: "naturaleza", icon: "🌿", name: "Naturaleza" },
  { id: "fauna", icon: "🐾", name: "Fauna" },
  { id: "granja", icon: "🐑", name: "Granja" },
  { id: "reciclaje", icon: "♻️", name: "Reciclaje" },
  { id: "circuito", icon: "🏪", name: "Mercado (Elaboración)" },
  { id: "mercado", icon: "🧺", name: "Almacén y Gestión" },
];

const ACHIEVEMENTS = {
  // 🌿 Familia Naturaleza (9)
  first_fish: { family: "naturaleza", icon: "🐟", name: "Pesca responsable", desc: "Pescá tu primer pez en el Dique." },
  fire_hero: { family: "naturaleza", icon: "🚒", name: "Guardián del bosque", desc: "Apagá un foco de incendio a tiempo en el Bosque." },
  river_clean: { family: "naturaleza", icon: "🌊", name: "Río cristalino", desc: "Llevá la pureza del Río al 100%." },
  water_cycle: { family: "naturaleza", icon: "🌧️", name: "Ciclo del agua", desc: "Llená la nube al 100% y hacé llover en Naturaleza." },
  pollinator_5: { family: "naturaleza", icon: "🐝", name: "Polinizador incansable", desc: "Polinizá 5 flores en la pradera." },
  reforester: { family: "naturaleza", icon: "🌱", name: "Reforestador", desc: "Replantá un árbol quemado con Compost o Humus." },
  dam_balance: { family: "naturaleza", icon: "⚖️", name: "Equilibrio del dique", desc: "Mantené el cardumen con al menos 7 peces y oxígeno ≥ 90%." },
  water_guardian: { family: "naturaleza", icon: "💧", name: "Guardián del agua", desc: "Sacá 20 residuos del Río en una sola partida." },
  fire_expert: { family: "naturaleza", icon: "🧯", name: "Bombero experto", desc: "Apagá 5 incendios en el Bosque." },

  // 🐾 Familia Fauna (6)
  naturalist: { family: "fauna", icon: "🐾", name: "Naturalista de San Luis", desc: "Descubrí las 7 fichas de fauna con doble clic en el Bosque." },
  friend_kimun: { family: "fauna", icon: "🦉", name: "Amigo de Kimün", desc: "Descubrí la ficha de la Lechucita serrana." },
  tracker: { family: "fauna", icon: "🧭", name: "Rastreador", desc: "Descubrí las fichas de Venado, Zorro, Comadreja y Tortuga." },
  high_bird: { family: "fauna", icon: "🦅", name: "Ave de altura", desc: "Descubrí la ficha del Cóndor andino." },
  apex_predator: { family: "fauna", icon: "🐆", name: "Depredador tope", desc: "Descubrí la ficha del Puma." },
  ichthyologist: { family: "fauna", icon: "🎣", name: "Íctico", desc: "Identificá las 3 especies de peces del Dique (Pejerrey, Trucha serrana, Carpa)." },

  // 🐑 Familia Granja (8)
  first_compost: { family: "granja", icon: "💩", name: "Primer compost", desc: "Juntá tu primer estiércol y producí compost." },
  closed_cycle: { family: "granja", icon: "🪱", name: "Ciclo cerrado", desc: "Conseguí tu primer humus en la Lombricompostera." },
  happy_animals: { family: "granja", icon: "💖", name: "Animales felices", desc: "Mantené los 4 animales del corral con stats ≥ 90 al mismo tiempo." },
  shearer: { family: "granja", icon: "✂️", name: "Esquilador", desc: "Esquilá una oveja o llama y obtené lana." },
  fresh_eggs: { family: "granja", icon: "🥚", name: "Huevos frescos", desc: "Juntá un huevo de la gallina." },
  productive_garden: { family: "granja", icon: "🥕", name: "Huerta productiva", desc: "Cosechá 10 cultivos en total." },
  food_sovereignty: { family: "granja", icon: "🌾", name: "Soberanía alimentaria", desc: "Guardá 20 semillas propias en tu inventario." },
  complete_farmer: { family: "granja", icon: "🚜", name: "Granjero completo", desc: "Visitá las 4 zonas de la Granja al menos una vez." },

  // ♻️ Familia Reciclaje (6)
  recycler_novice: { family: "reciclaje", icon: "♻️", name: "Clasificador novato", desc: "Clasificá tu primer residuo correctamente." },
  recycler_expert: { family: "reciclaje", icon: "🌿", name: "Clasificador experto", desc: "Clasificá 10 residuos correctamente." },
  separator: { family: "reciclaje", icon: "🗂️", name: "Separador", desc: "Clasificá al menos 1 residuo de cada uno de los 5 tachos." },
  tech_responsible: { family: "reciclaje", icon: "🔋", name: "Tecnólogo responsable", desc: "Clasificá un residuo tecnológico (pila, celular, etc.)." },
  recovered_material: { family: "reciclaje", icon: "📦", name: "Material recuperado", desc: "Obtené 10 materiales reciclados." },
  complete_recycler: { family: "reciclaje", icon: "🌍", name: "Reciclador completo", desc: "Clasificá 25 residuos en total." },

  // 🏭 Familia Circuito Productivo (9)
  first_hilo: { family: "circuito", icon: "🧵", name: "Primer hilo", desc: "Hilá lana en la rueda del Telar." },
  first_tejido: { family: "circuito", icon: "🧣", name: "Primer tejido", desc: "Tejé tu primer tejido artesanal con 2 hilos." },
  first_mermelada: { family: "circuito", icon: "🍯", name: "Primera mermelada", desc: "Elaborá una mermelada con 3 frutas." },
  first_conserva: { family: "circuito", icon: "🥫", name: "Primera conserva", desc: "Elaborá una conserva con 3 verduras." },
  first_harina: { family: "circuito", icon: "🥖", name: "Primera harina", desc: "Molé 2 cereales para obtener harina." },
  first_manualidad: { family: "circuito", icon: "🎨", name: "Primera manualidad", desc: "Creá una manualidad con 3 materiales reciclados." },
  artisan: { family: "circuito", icon: "🏺", name: "Artesano", desc: "Elaborá 5 productos procesados en total (mermeladas, conservas o harina)." },
  weaver: { family: "circuito", icon: "🧶", name: "Tejedor", desc: "Tejé 5 tejidos en total." },
  creative_maker: { family: "circuito", icon: "✨", name: "Creativo", desc: "Creá 5 manualidades en total." },

  // 🧺 Familia Almacén y Gestión (14)
  first_sale: { family: "mercado", icon: "💰", name: "Primera venta", desc: "Atendé tu primer cliente en el Almacén." },
  first_fresh_sale: { family: "mercado", icon: "🥗", name: "Primera venta fresca", desc: "Vendé fruta o verdura fresca en el Almacén." },
  fresh_vs_processed: { family: "mercado", icon: "⚖️", name: "Doble camino", desc: "Vendé fresco y elaborado de un mismo cultivo (fruta + mermelada o verdura + conserva)." },
  five_sales: { family: "mercado", icon: "🛒", name: "5 ventas", desc: "Alcanzá 5 ventas en el Almacén." },
  ten_sales: { family: "mercado", icon: "🧺", name: "10 ventas", desc: "Alcanzá 10 ventas en el Almacén." },
  twenty_sales: { family: "mercado", icon: "🏪", name: "20 ventas", desc: "Alcanzá 20 ventas en el Almacén." },
  fifty_sales: { family: "mercado", icon: "👑", name: "50 ventas", desc: "Alcanzá 50 ventas en el Almacén." },
  hundred_coins: { family: "mercado", icon: "💎", name: "100 monedas", desc: "Acumulá 100 monedas." },
  rank_aprendiz: { family: "mercado", icon: "🌱", name: "Aprendiz", desc: "Alcanzá el rango Aprendiz (primera venta)." },
  rank_emprendedor: { family: "mercado", icon: "🌟", name: "Emprendedor", desc: "Alcanzá el rango Emprendedor (5 ventas)." },
  rank_empresario: { family: "mercado", icon: "💼", name: "Empresario", desc: "Alcanzá el rango Empresario (15 ventas)." },
  rank_magnate: { family: "mercado", icon: "🏆", name: "Magnate", desc: "Alcanzá el rango Magnate (30 ventas)." },
  market_upgraded: { family: "mercado", icon: "⭐", name: "Almacén mejorado", desc: "Invertí 50 monedas para mejorar el Almacén (precios ×2)." },
  reinvestment: { family: "mercado", icon: "🔁", name: "Reinversión", desc: "Comprá 10 semillas en la Tienda." },
};

const state = {
  frutas: 0,
  verduras: 0,
  cereales: 0,
  harina: 0,
  compost: 3,
  humus: 0,
  abonoConejo: 0,
  lana: 0,
  huevos: 0,
  peces: 0,
  monedas: 0,
  puntos: 0,
  materialReciclado: 0,
  productosVendidos: 0,
  wormFood: 0,
  wormsReady: false,
  progress: {
    pollinated: 0,
    riverCleaned: 0,
    firesOut: 0,
    fishSpeciesCaught: new Set(),
    harvests: 0,
    harvestByType: { frutas: 0, verduras: 0, cereales: 0 },
    soldByProduct: {},
    maxRiverPurity: 80,
    plantedCount: 0,
    animalsCared: 0,
    farmZonesVisited: new Set(),
    recycledCount: 0,
    recycledTypes: new Set(),
    materialsEarned: 0,
    processedCount: 0,
    wovenCount: 0,
    craftsCount: 0,
    seedsBought: 0,
  },
  guideMode: false,
  guideReminderTimer: 0,
  guideCompletedIds: new Set(),
  kimunErrors: {
    binWrong: 0,
    animalNoFood: 0,
    fishLowBalance: 0,
    wormNotReady: 0,
    plantNoCompost: 0,
    plantNoSeeds: 0,
    telarNoLana: 0,
    telarNoHilo: 0,
    procesarNoInput: 0,
    creativeNoMaterial: 0,
    burnedTreeNoCompost: 0,
    marketNoProduct: 0,
  },
  tutorial: {
    active: false,
    step: 0,
    completed: false,
  },
  seeds: {
    Frutilla: 3,
    Zanahoria: 3,
    Maíz: 2,
    Uvas: 1,
    Sandía: 1,
    Manzana: 0,
    Pimiento: 2,
    Brócoli: 2,
    Batata: 1,
    Trigo: 2,
    Hierbas: 2,
  },
  animals: [
          {
            type: "gallina",
            emoji: "🐔",
            nombre: "Gallina",
            count: 1,
            food: 60,
            water: 60,
            clean: 60,
            hasPoop: false,
            poopTimer: 0,
            wool: true,
            woolTimer: 0,
            shake: 0,
            bobOffset: 0,
          },
          {
            type: "llama",
            emoji: "🦙",
            nombre: "Llama",
            count: 1,
            food: 60,
            water: 60,
            clean: 60,
            hasPoop: false,
            poopTimer: 0,
            wool: true,
            woolTimer: 0,
            shake: 0,
            bobOffset: 1,
          },
          {
            type: "oveja",
            emoji: "🐑",
            nombre: "Oveja",
            count: 1,
            food: 60,
            water: 60,
            clean: 60,
            hasPoop: false,
            poopTimer: 0,
            wool: true,
            woolTimer: 0,
            shake: 0,
            bobOffset: 2,
          },
          {
            type: "conejo",
            emoji: "🐰",
            nombre: "Conejo",
            count: 1,
            food: 60,
            water: 60,
            clean: 60,
            hasPoop: false,
            poopTimer: 0,
            wool: false,
            woolTimer: 0,
            shake: 0,
            bobOffset: 3,
          },
        ],
  plots: Array.from({ length: 12 }, () => ({
    estado: "vacio",
    agua: 1,
    growth: 0,
    crop: null,
  })),
  binShake: [0, 0, 0, 0, 0],
  trash: null,
  trashBag: [],
  trashTimer: 0,
  particles: [],
  time: 0,
  selectingSeedFor: null,
  farmRainNotice: null,
  soilMoistureCharges: 0,
  flowers: [
    { x: 565, y: 542, emoji: "🌻", estado: "cerrada", timer: 0 },
    { x: 675, y: 532, emoji: "🌸", estado: "cerrada", timer: 0 },
    { x: 795, y: 542, emoji: "🌼", estado: "cerrada", timer: 0 },
    { x: 910, y: 532, emoji: "🌺", estado: "cerrada", timer: 0 },
    { x: 615, y: 608, emoji: "🌷", estado: "cerrada", timer: 0 },
    { x: 735, y: 602, emoji: "🌹", estado: "cerrada", timer: 0 },
    { x: 855, y: 608, emoji: "🪷", estado: "cerrada", timer: 0 },
    { x: 935, y: 600, emoji: "🌻", estado: "cerrada", timer: 0 },
  ],
  pollinators: [
    { x: 590, y: 476, emoji: "🐝", speed: 120, angle: 0.4, target: null },
    { x: 695, y: 494, emoji: "🦋", speed: 95, angle: 2.3, target: null },
    { x: 795, y: 482, emoji: "🐝", speed: 112, angle: 1.1, target: null },
    { x: 880, y: 498, emoji: "🦋", speed: 92, angle: 3.5, target: null },
    { x: 745, y: 472, emoji: "🪲", speed: 85, angle: 1.8, target: null },
  ],
  nature: {
    riverPurity: 80,
    riverTrash: [],
    riverSpawnTimer: 1.2,
    oxygen: 88,
    fishes: [
      { x: 575, y: 176, vx: 30, nombre: "Pejerrey", emoji: "🐟", sprite: "fish_pejerrey", sx: 1.16, sy: 0.84, size: 28, phase: 0 },
      { x: 650, y: 224, vx: -25, nombre: "Trucha serrana", emoji: "🐟", sprite: "fish_trucha", sx: 1.04, sy: 0.96, size: 30, phase: 1.2 },
      { x: 740, y: 186, vx: 22, nombre: "Carpa", emoji: "🐟", sprite: "fish_carpa", sx: 0.96, sy: 1.12, size: 33, phase: 2.4 },
      { x: 835, y: 244, vx: -28, nombre: "Pejerrey", emoji: "🐟", sprite: "fish_pejerrey", sx: 1.16, sy: 0.84, size: 31, phase: 3.6 },
      { x: 610, y: 266, vx: 26, nombre: "Trucha serrana", emoji: "🐟", sprite: "fish_trucha", sx: 1.04, sy: 0.96, size: 27, phase: 4.8 },
      { x: 785, y: 212, vx: -22, nombre: "Carpa", emoji: "🐟", sprite: "fish_carpa", sx: 0.96, sy: 1.12, size: 32, phase: 5.5 },
      { x: 885, y: 186, vx: -26, nombre: "Pejerrey", emoji: "🐟", sprite: "fish_pejerrey", sx: 1.16, sy: 0.84, size: 29, phase: 6.2 },
    ],
    fishSpawnProgress: 0,
    trees: [
      // Fila superior del bosque (7 árboles frondosos)
      { x: 64, y: 462, emoji: "🌲", size: 54, estado: "sano", fireTimer: 0 },
      { x: 118, y: 457, emoji: "🌳", size: 58, estado: "sano", fireTimer: 0 },
      { x: 176, y: 464, emoji: "🌲", size: 54, estado: "sano", fireTimer: 0 },
      { x: 235, y: 458, emoji: "🌳", size: 58, estado: "sano", fireTimer: 0 },
      { x: 295, y: 464, emoji: "🌲", size: 54, estado: "sano", fireTimer: 0 },
      { x: 355, y: 457, emoji: "🌳", size: 58, estado: "sano", fireTimer: 0 },
      { x: 418, y: 462, emoji: "🌲", size: 54, estado: "sano", fireTimer: 0 },
      // Fila media con claros de césped entre arboledas (5 árboles)
      { x: 62, y: 526, emoji: "🌳", size: 56, estado: "sano", fireTimer: 0 },
      { x: 120, y: 522, emoji: "🌲", size: 54, estado: "sano", fireTimer: 0 },
      { x: 252, y: 524, emoji: "🌳", size: 58, estado: "sano", fireTimer: 0 },
      { x: 388, y: 522, emoji: "🌲", size: 54, estado: "sano", fireTimer: 0 },
      { x: 442, y: 528, emoji: "🌳", size: 56, estado: "sano", fireTimer: 0 },
      // Fila inferior con claros de pasto al frente (3 árboles)
      { x: 76, y: 588, emoji: "🌲", size: 56, estado: "sano", fireTimer: 0 },
      { x: 214, y: 586, emoji: "🌳", size: 58, estado: "sano", fireTimer: 0 },
      { x: 358, y: 588, emoji: "🌲", size: 56, estado: "sano", fireTimer: 0 },
    ],
    fireSpawnTimer: 9,
    forestTrash: [],
    forestSpawnTimer: 1.8,
    fauna: [
      {
        emoji: "🦌",
        nombre: "Venado de las Pampas",
        cientifico: "Ozotoceros bezoarticus",
        rol: "Herbívoro de pastizales · Monumento Natural",
        dato: "Es Monumento Natural Provincial de San Luis. Se alimenta de pastos nativos y brotes tiernos, y corre velozmente para escapar de sus depredadores.",
        habitat: "📍 Hábitat: Pastizales naturales y montes abiertos del sur y centro de San Luis.",
        x: 154,
        y: 498,
        size: 33,
        phase: 0.5,
        facing: 1,
        perched: false,
        fade: 1,
        moveTimer: 7,
        lastTap: 0,
        msg: "🦌 Venado de las Pampas · Monumento Natural de San Luis.",
        ficha: "🦌 Venado de las Pampas: Monumento Natural. Herbívoro de pastizales.",
      },
      {
        emoji: "🦉",
        nombre: "Lechucita serrana",
        cientifico: "Athene cunicularia",
        rol: "Rapaz nocturna · Control natural de plagas",
        dato: "¡Familia de Kimün! Tiene una vista y un oído extraordinarios. Ayuda a mantener el equilibrio del campo comiendo insectos grandes y pequeños roedores.",
        habitat: "📍 Hábitat: Montes, pastizales y zonas serranas de toda la provincia.",
        x: 235,
        y: 440,
        size: 21,
        phase: 1.8,
        facing: 1,
        perched: true,
        treeIdx: 3,
        fade: 1,
        moveTimer: 9,
        lastTap: 0,
        msg: "🦉 Lechucita serrana · Vigila desde las copas.",
        ficha: "🦉 Lechucita serrana: Rapaz nocturna. Familia de Kimün.",
      },
      {
        emoji: "🦊",
        nombre: "Zorro gris serrano",
        cientifico: "Lycalopex gymnocercus",
        rol: "Omnívoro · Controlador y dispersor de semillas",
        dato: "Come frutos nativos, insectos y roedores. Al caminar por el monte dispersa semillas que ayudan a regenerar los árboles y arbustos autóctonos.",
        habitat: "📍 Hábitat: Sierras, quebradas y bosques nativos de San Luis.",
        x: 348,
        y: 556,
        size: 23,
        phase: 3.1,
        facing: -1,
        perched: false,
        fade: 1,
        moveTimer: 8,
        lastTap: 0,
        msg: "🦊 Zorro gris serrano · Curioso habitante del monte.",
        ficha: "🦊 Zorro gris serrano: Omnívoro. Controla plagas del monte.",
      },
      {
        emoji: "🐢",
        nombre: "Tortuga terrestre argentina",
        cientifico: "Chelonoidis chilensis",
        rol: "Herbívora del monte · Especie protegida",
        dato: "Se alimenta de hojas, frutos y flores silvestres, y hiberna bajo tierra en invierno. Nunca debe tenerse como mascota: su lugar es el monte nativo.",
        habitat: "📍 Hábitat: Monte y Espinal seco de San Luis.",
        x: 108,
        y: 564,
        size: 21,
        phase: 4.4,
        facing: 1,
        perched: false,
        fade: 1,
        moveTimer: 11,
        lastTap: 0,
        msg: "🐢 Tortuga terrestre argentina · Camina tranquila por el monte.",
        ficha: "🐢 Tortuga terrestre: Herbívora del monte. Especie protegida.",
      },
      {
        emoji: "🦡",
        nombre: "Comadreja overa",
        cientifico: "Didelphis albiventris",
        rol: "Marsupial autóctono · Aliada del ecosistema",
        dato: "Es un marsupial (lleva a sus crías en una bolsa, como el canguro). Es inofensiva y muy valiosa porque come insectos, alacranes, garrapatas y roedores.",
        habitat: "📍 Hábitat: Montes, arboledas y zonas cercanas a arroyos de San Luis.",
        x: 286,
        y: 596,
        size: 22,
        phase: 5.5,
        facing: -1,
        perched: false,
        fade: 1,
        moveTimer: 9.5,
        lastTap: 0,
        msg: "🦡 Comadreja overa · Marsupial autóctono de San Luis.",
        ficha: "🦡 Comadreja overa: Marsupial. Come insectos y roedores.",
      },
      {
        emoji: "🐆",
        nombre: "Puma",
        cientifico: "Puma concolor",
        rol: "Depredador tope · Regulador del ecosistema",
        dato: "Es el felino más grande de San Luis. Al estar en la cima de la cadena alimentaria, regula las poblaciones de herbívoros y mantiene sano el bosque nativo.",
        habitat: "📍 Hábitat: Sierras, quebradas y montes nativos con baja intervención humana.",
        x: 410,
        y: 594,
        size: 31,
        phase: 3.9,
        facing: 1,
        perched: false,
        fade: 1,
        moveTimer: 10,
        lastTap: 0,
        msg: "🐆 Puma · Gran felino nativo de nuestras sierras y montes.",
        ficha: "🐆 Puma: Depredador tope. Regula las poblaciones.",
      },
      {
        emoji: "🦅",
        nombre: "Cóndor andino",
        cientifico: "Vultur gryphus",
        rol: "Carroñero planeador · Guardián de las sierras",
        dato: "Aprovecha las corrientes de aire para planear kilómetros casi sin aletear. Al alimentarse de carroña limpia naturalmente el ambiente y evita enfermedades.",
        habitat: "📍 Hábitat: Altas cumbres de las Sierras de San Luis y Comechingones.",
        x: 240,
        y: 454,
        size: 29,
        phase: 2.1,
        facing: -1,
        vx: 26,
        perched: false,
        flying: true,
        fade: 1,
        moveTimer: 99,
        lastTap: 0,
        msg: "🦅 Cóndor andino · Planea sobre las sierras de San Luis.",
        ficha: "🦅 Cóndor andino: Carroñero planeador de las sierras.",
      },
    ],
    speciesDiscovered: new Set(),
    // Ciclo del Agua y Lluvia (corre exclusivamente mientras estás en Naturaleza)
    cloudFill: 10,
    cloudRate: 0,
    isRaining: false,
    rainType: "clean",
    rainTimer: 0,
    rainDuration: 11,
    rainDrops: Array.from({ length: 44 }, () => ({
      x: 20 + Math.random() * 960,
      y: 52 + Math.random() * 612,
      len: 10 + Math.random() * 9,
      speed: 360 + Math.random() * 140,
    })),
  },
  worms: Array.from({ length: 7 }, () => ({
    x: 0,
    y: 0,
    angle: Math.random() * Math.PI * 2,
    speed: 15 + Math.random() * 10,
    timer: Math.random() * 5,
  })),
  wormDebris: [
    { emoji: "🍎", x: 0.2, y: 0.3, rot: 0.3, timer: 2 },
    { emoji: "🍌", x: 0.6, y: 0.2, rot: -0.4, timer: 4 },
    { emoji: "🥚", x: 0.8, y: 0.7, rot: 0.15, timer: 1 },
    { emoji: "🍂", x: 0.3, y: 0.8, rot: -0.2, timer: 6 },
    { emoji: "🥬", x: 0.9, y: 0.4, rot: 0.5, timer: 3 },
  ],
  currentView: "nature",
  natureMode: true,
  workshopMode: false,
  telar: { hilo: 0, tejido: 0, spin: 0, wheelAngle: 0 },
  conservas: {
    mermelada: 0,
    mermeladaSlots: [false, false, false],
    conserva: 0,
    conservaSlots: [false, false, false],
    harinaSlots: [false, false],
  },
  creativo: { manualidad: 0, used: 0 },
  mercado: { customers: [], spawnTimer: 3, totalSold: 0, upgraded: false },
  lastSale: null,
  achievements: new Set(),
  shownFacts: new Set(),
  hints: [],
};

const SLOT_OFFSETS = [-100, 0, 100];
const FRUIT_SLOTS = ["🍓", "🍉", "🍎"];
const VEGGIE_SLOTS = ["🥕", "🥦", "🍠"];
const MATERIAL_SLOTS = ["📦", "🧴", "🫙"];

const BASURA = [
  { icon: "🍎", tipo: "organico" },
  { icon: "🍌", tipo: "organico" },
  { icon: "🍞", tipo: "organico" },
  { icon: "🍂", tipo: "organico" },
  { icon: "🥚", tipo: "organico" },
  { icon: "🍇", tipo: "organico" },
  { icon: "🥦", tipo: "organico" },
  { icon: "📰", tipo: "papel" },
  { icon: "📦", tipo: "papel" },
  { icon: "🗞️", tipo: "papel" },
  { icon: "📚", tipo: "papel" },
  { icon: "📄", tipo: "papel" },
  { icon: "✉️", tipo: "papel" },
  { icon: "🧴", tipo: "plastico" },
  { icon: "🥤", tipo: "plastico" },
  { icon: "🛍️", tipo: "plastico" },
  { icon: "🪥", tipo: "plastico" },
  { icon: "🥡", tipo: "plastico" },
  { icon: "🍾", tipo: "vidrio" },
  { icon: "🫙", tipo: "vidrio" },
  { icon: "🥛", tipo: "vidrio" },
  { icon: "🍶", tipo: "vidrio" },
  { icon: "🔋", tipo: "tecnologico" },
  { icon: "💡", tipo: "tecnologico" },
  { icon: "📱", tipo: "tecnologico" },
  { icon: "🔌", tipo: "tecnologico" },
  { icon: "⌨️", tipo: "tecnologico" },
  { icon: "💾", tipo: "tecnologico" },
  { icon: "🖨️", tipo: "tecnologico" },
  { icon: "🖱️", tipo: "tecnologico" },
  { icon: "💻", tipo: "tecnologico" },
];
// En el Río y el Bosque solo aparecen residuos no-orgánicos habituales al aire libre
const BASURA_INORGANICA = BASURA.filter(
  (b) => b.tipo !== "organico" && !["⌨️", "💾", "🖨️", "🖱️", "💻"].includes(b.icon),
);
// Restos orgánicos que se generan al cosechar en la Huerta (para clasificar en Orgánico 🍃)
const BASURA_ORGANICA = BASURA.filter((b) => b.tipo === "organico");
// Especies de agua dulce típicas de los diques de San Luis (Pejerrey, Trucha serrana y Carpa)
const FISH_SPECIES = [
  { nombre: "Pejerrey", emoji: "🐟", sprite: "fish_pejerrey", sx: 1.16, sy: 0.84, baseSize: 28 },
  { nombre: "Trucha serrana", emoji: "🐟", sprite: "fish_trucha", sx: 1.04, sy: 0.96, baseSize: 30 },
  { nombre: "Carpa", emoji: "🐟", sprite: "fish_carpa", sx: 0.96, sy: 1.12, baseSize: 33 },
];
const BINS = [
  { tipo: "organico", nombre: "Orgánico", color: "#5aa832", icon: "🍃" },
  { tipo: "plastico", nombre: "Plástico", color: "#d9a521", icon: "🧴" },
  { tipo: "papel", nombre: "Papel", color: "#3d7fc4", icon: "📄" },
  { tipo: "vidrio", nombre: "Vidrio", color: "#2a9d8f", icon: "🫙" },
  {
    tipo: "tecnologico",
    nombre: "Tecnología",
    color: "#607d8b",
    icon: "🔋",
  },
];

function moodColor(v) {
  if (isHighContrastMode()) {
    return v > 60 ? "#00e676" : v > 30 ? "#ffe600" : "#ff1744";
  }
  return v > 60 ? "#4ec96b" : v > 30 ? "#f0c419" : "#e74c3c";
}
function moodFace(v) {
  return v > 60 ? "😊" : v > 30 ? "😐" : "😢";
}

let msgTimeout = null;
function decir(t, color = "#9be08a", duration = 4500, voiceOpts = null) {
  const msgEl = document.getElementById("msg");
  if (!msgEl) return;
  msgEl.textContent = t;
  msgEl.style.color = isHighContrastMode()
    ? "#ffe600"
    : isLightTheme
      ? "#2e7d32"
      : color;
  clearTimeout(msgTimeout);
  msgTimeout = setTimeout(() => {
    const el = document.getElementById("msg");
    if (el) el.textContent = "";
  }, duration);
  if (window.KimunA11y) window.KimunA11y.onSay(t, voiceOpts);
  if (window.KimunA11y2 && isPlaying) window.KimunA11y2.announce(t, "polite");
}

function showToast(message) {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3100);
  if (window.KimunA11y) window.KimunA11y.onToast(message);
}

// =========================================================================
// SISTEMA DE AYUDA DE KIMÜN (CAPAS 1, 2, 3 Y 4)
// =========================================================================

// ── CAPA 1: KIMÜN REACTIVO (REGLA DE LAS 3 VECES) ──
const KIMUN_ERROR_MESSAGES = {
  binWrong:
    "Ese residuo no va ahí. Fijate el dibujito del tacho: orgánico 🍃, plástico 🧴, papel 📄, vidrio 🫙 o tecnología 🔋.",
  animalNoFood:
    "Los conejos comen verduras 🥕 y los animales grandes comen cereales 🌾. Plantá y cosechá en la Huerta (¡ya tenés semillas guardadas!).",
  fishLowBalance:
    "Dejá siempre al menos 3 peces en el dique: si no, el oxígeno baja y no se reproducen. La pesca sostenible cuida el futuro.",
  wormNotReady:
    "Las lombrices todavía están comiendo. Alimentalas con compost ♻️ (+30%) o con abono de conejo 🐰 (+60%, ¡vale el doble!) hasta llegar al 100%, y después juntás el humus 🪱.",
  plantNoCompost:
    "Para plantar necesitás 1 semilla + 1 compost. El compost sale del estiércol 💩 del corral, de clasificar residuos o convirtiendo tu abono de conejo 🐰 (+4♻️).",
  plantNoSeeds:
    "No te quedan semillas de ese cultivo. Podés comprar más en la Tienda 🛒 o conseguir semillas polinizando flores 🐝 en Naturaleza.",
  telarNoLana:
    "Para hilar necesitás lana 🧶. Esquilá ovejas 🐑 o llamas 🦙 en el Corral de la Granja y después volvé al Telar.",
  telarNoHilo:
    "Para tejer necesitás 2 hilos 🧵. Hacé click 5 veces en la rueca del Telar con lana para conseguir 1 hilo.",
  procesarNoInput:
    "Te falta materia prima para elaborar. Cosechá frutas, verduras o cereales en la Huerta (o polinizá flores 🐝 para juntar frutas).",
  creativeNoMaterial:
    "Te faltan materiales reciclados 📦. Juntá residuos en el río o el bosque y clasificalos en Reciclaje para crear manualidades 🎨.",
  burnedTreeNoCompost:
    "Para replantar un árbol quemado necesitás 1 Compost ♻️ o 1 Humus 🪱. Podés conseguirlos limpiando el Corral o reciclando en la Granja.",
  marketNoProduct:
    "Todavía no tenés el producto que pide este cliente. Podés elaborarlo acá en el Mercado o juntarlo en la Granja.",
};

let kimunBubbleTimeout = null;
let kimunLastSpokeAt = 0;
const kimunErrorLastSpoke = {};

function positionKimunBubble() {
  const bubble = document.getElementById("kimun-bubble");
  const btn = document.getElementById("btn-kimun");
  if (!bubble || bubble.hidden || !btn) return;

  const rect = btn.getBoundingClientRect();
  const bw = bubble.offsetWidth || 300;
  const bh = bubble.offsetHeight || 100;
  const margin = 10;

  let left = rect.right + 10;
  if (left + bw > window.innerWidth - margin) {
    left = Math.max(margin, rect.left - bw - 10);
  }
  let top = rect.top;
  if (top + bh > window.innerHeight - margin) {
    top = Math.max(margin, window.innerHeight - bh - margin);
  }
  bubble.style.left = `${Math.round(left)}px`;
  bubble.style.top = `${Math.round(top)}px`;
}

function hideKimunBubble() {
  const bubble = document.getElementById("kimun-bubble");
  const btn = document.getElementById("btn-kimun");
  if (bubble) bubble.hidden = true;
  if (btn) btn.classList.remove("kimun-speaking");
  clearTimeout(kimunBubbleTimeout);
}

function kimunSpeak(message, duration = 8500, voiceOpts = null) {
  const bubble = document.getElementById("kimun-bubble");
  const textEl = document.getElementById("kimun-bubble-text");
  const btn = document.getElementById("btn-kimun");
  if (!bubble || !textEl) return;

  textEl.textContent = message;
  bubble.hidden = false;
  positionKimunBubble();

  if (btn) {
    btn.classList.remove("kimun-speaking");
    void btn.offsetWidth;
    btn.classList.add("kimun-speaking");
  }
  playSound("pop");
  kimunLastSpokeAt = Date.now();
  state.guideReminderTimer = 0;
  if (window.KimunA11y) window.KimunA11y.onKimunSpeak(message, voiceOpts);
  if (window.KimunA11y2 && isPlaying) window.KimunA11y2.announce(message, "polite");

  clearTimeout(kimunBubbleTimeout);
  kimunBubbleTimeout = setTimeout(() => {
    hideKimunBubble();
  }, duration);
}

function registerKimunError(errorKey) {
  if (!state.kimunErrors || !(errorKey in state.kimunErrors)) return;
  state.kimunErrors[errorKey]++;
  if (state.kimunErrors[errorKey] < 3) return;

  const now = Date.now();
  const lastSame = kimunErrorLastSpoke[errorKey] || 0;
  if (now - lastSame < 10000 || now - kimunLastSpokeAt < 3500) {
    state.kimunErrors[errorKey] = 3;
    return;
  }
  const msg = KIMUN_ERROR_MESSAGES[errorKey];
  if (msg) {
    kimunSpeak(msg, 9000);
    kimunErrorLastSpoke[errorKey] = now;
  }
  state.kimunErrors[errorKey] = 0;
}

function resetKimunError(errorKey) {
  if (state.kimunErrors && errorKey in state.kimunErrors) {
    state.kimunErrors[errorKey] = 0;
  }
}

// ── CAPA 2: BOTÓN 🦉 DINÁMICO ("¿QUÉ HAGO AHORA?") ──
// Regla anti-sobreestimulación: Kimün prioriza siempre el escenario activo (los demás están congelados en pausa)
function getKimunSuggestion() {
  const n = state.nature;
  const view = state.currentView;
  const totalSeeds = Object.values(state.seeds).reduce((acc, v) => acc + (v || 0), 0);

  if (view === "nature") {
    if (n.trees.some((t) => t.estado === "fuego")) {
      return {
        text: "🔥 ¡Hay un foco de incendio en el Bosque! Tocalo rápido para apagarlo con agua antes de que se queme el árbol.",
        actionLabel: null,
        actionFn: null,
      };
    }
    if (n.isRaining) {
      return {
        text: "🌧️ Está lloviendo fuerte en Naturaleza. Esperá a que baje la crecida antes de acercarte al río o al dique. ¡Mientras tanto podés descansar o ir a la Granja!",
        actionLabel: "Ir a Granja 🌾",
        actionFn: () => switchView("farm"),
      };
    }
    if (n.riverTrash.length > 0) {
      return {
        text: "🌊 El río tiene residuos flotando. Tocalos para sacarlos del agua y guardarlos en tu bolsa 🎒.",
        actionLabel: null,
        actionFn: null,
      };
    }
    if (n.fishes.length <= 3 || n.oxygen < 55) {
      const lowPurity = n.riverPurity < 65;
      return {
        text: lowPurity
          ? "🫧 El oxígeno del dique está bajo. Mantené el río limpio para que el agua vuelva a oxigenarse."
          : "🐟 El dique necesita recuperar su equilibrio. Dejá que se reproduzcan los peces antes de volver a pescar.",
        actionLabel: null,
        actionFn: null,
      };
    }
    if (n.trees.some((t) => t.estado === "quemado")) {
      return {
        text: "🌱 Hay un árbol quemado en el Bosque. Tocalo para replantarlo usando 1 Compost ♻️ o 1 Humus 🪱.",
        actionLabel: null,
        actionFn: null,
      };
    }
    if (n.forestTrash.length > 0) {
      return {
        text: "🌲 Hay residuos en el césped del Bosque. Juntalos para tu bolsa 🎒 y así cuidar la fauna autóctona.",
        actionLabel: null,
        actionFn: null,
      };
    }
    return {
      text: "✨ ¡Naturaleza está súper cuidada! Podés tocar los polinizadores 🐝 para conseguir frutas y semillas, o pasar tranquilo a la Granja (Naturaleza queda en pausa).",
      actionLabel: "Ir a Granja 🌾",
      actionFn: () => switchView("farm"),
    };
  }

  if (view === "farm") {
    if (state.plots.some((p) => p.estado === "listo")) {
      return {
        text: "🥕 ¡Tenés cultivos listos para cosechar en la Huerta! Tocalos para juntar alimentos, +2 semillas y restos orgánicos.",
        actionLabel: null,
        actionFn: null,
      };
    }
    if (state.animals.some((a) => a.hasPoop || a.food < 45 || a.water < 45 || a.clean < 45)) {
      return {
        text: "🐑 Los animales del Corral necesitan cuidados (agua, cepillado, comida o limpieza). Tocalos para que estén contentos.",
        actionLabel: null,
        actionFn: null,
      };
    }
    if (state.wormsReady) {
      return {
        text: "🪱 ¡Las lombrices terminaron! Tocá el cajón de la Lombricompostera para juntar tu Humus.",
        actionLabel: null,
        actionFn: null,
      };
    }
    if (state.abonoConejo > 0) {
      return {
        text: `🐰 Tenés ${state.abonoConejo} Abono de conejo. Podés usarlo en la Lombricompostera (vale el doble: +60% para Humus o +4 Compost ♻️) o venderlo aparte en el Almacén 🧺.`,
        actionLabel: "Ir al Mercado 🏪",
        actionFn: () => switchView("workshop"),
      };
    }
    if (state.trash || state.trashBag.length > 0) {
      return {
        text: "♻️ Tenés residuos en tu bolsa 🎒 esperando clasificación. Lleválos al tacho correcto en Reciclaje para juntar materiales y compost.",
        actionLabel: null,
        actionFn: null,
      };
    }
    if (state.compost > 0 && totalSeeds > 0 && !state.plots.some((p) => p.estado === "creciendo")) {
      return {
        text: "🌱 Tenés compost ♻️ y semillas guardadas. Tocá una parcela vacía en la Huerta para plantar tu próxima cosecha.",
        actionLabel: null,
        actionFn: null,
      };
    }
    if (state.monedas >= 15 && totalSeeds === 0) {
      return {
        text: `🪙 Tenés ${state.monedas} monedas y te quedaste sin semillas. ¡Pasá por la Tienda para comprar nuevas semillas!`,
        actionLabel: "Abrir Tienda 🛒",
        actionFn: () => openShop(),
      };
    }
    return {
      text: "✨ ¡La Granja está en orden! Cuando quieras podés pasar al Mercado o volver a Naturaleza (la Granja queda congelada en pausa).",
      actionLabel: "Ir al Mercado 🏪",
      actionFn: () => switchView("workshop"),
    };
  }

  // Escenario activo: Mercado (workshop)
  if (state.frutas >= 3 || state.verduras >= 3 || state.cereales >= 2) {
    let detalle = "frutas 🍎 para hacer mermelada 🍯";
    if (state.frutas < 3 && state.verduras >= 3) detalle = "verduras 🥕 para hacer conserva 🥫";
    else if (state.frutas < 3 && state.verduras < 3 && state.cereales >= 2) detalle = "cereales 🌾 para moler harina 🥖";
    return {
      text: `🍯 ¡Tenés ${detalle}! Tocá los espacios de Procesados para elaborar y ganar más monedas.`,
      actionLabel: null,
      actionFn: null,
    };
  }
  if (state.lana >= 1 || state.telar.hilo >= 2) {
    return {
      text: state.telar.hilo >= 2
        ? "🧣 ¡Ya tenés 2 hilos! Tocá el botón Tejer en el Telar para crear un abrigo."
        : "🧶 Tenés lana lista en el Telar. Hacé 5 toques en la rueca para conseguir 1 hilo 🧵.",
      actionLabel: null,
      actionFn: null,
    };
  }
  if (state.materialReciclado >= 3) {
    return {
      text: "🎨 Tenés 3 materiales reciclados 📦. Transformalos en una manualidad única en Reciclaje Creativo.",
      actionLabel: null,
      actionFn: null,
    };
  }
  const sellableCount =
    state.telar.tejido +
    state.huevos +
    state.peces +
    state.conservas.mermelada +
    state.conservas.conserva +
    state.harina +
    state.creativo.manualidad +
    state.humus +
    state.abonoConejo;
  if (sellableCount > 0) {
    return {
      text: "🧺 ¡Tenés productos listos para vender en el Almacén! Tocá a los clientes cuando lleguen para ganar monedas 🪙.",
      actionLabel: null,
      actionFn: null,
    };
  }
  if (state.monedas >= 50 && !state.mercado.upgraded) {
    return {
      text: `🪙 ¡Juntaste ${state.monedas} monedas! Podés tocar "Mejorar x2" en el Almacén para duplicar tus precios, o abrir la Tienda.`,
      actionLabel: "Abrir Tienda 🛒",
      actionFn: () => openShop(),
    };
  }
  return {
    text: "✨ ¡Todo tranquilo en el Mercado! Cuando quieras, volvé a la Granja o a Naturaleza para juntar más cosechas, lana o abono.",
    actionLabel: "Ir a Granja 🌾",
    actionFn: () => switchView("farm"),
  };
}

function getKimunPlaceInfo() {
  if (state.currentView === "nature") {
    return "🏞️ Estás en Naturaleza de San Luis.\nAcá cuidás el río 🌊, el dique 🐟, el bosque nativo 🌲 y los polinizadores 🐝. Todo lo que protegés acá ayuda al resto de la granja y completa el ciclo del agua ☀️→☁️→🌧️.";
  }
  if (state.currentView === "farm") {
    return "🌾 Estás en la Granja Productiva Demostrativa \"Cruz de Piedra\".\nAcá cuidás a los animales 🐑, cultivás la huerta 🥕, clasificás residuos ♻️ y producís humus con las lombrices 🪱.";
  }
  return "🏪 Estás en el Mercado.\nAcá transformás tu producción en el Telar 🧶, Procesados 🍯 y Reciclaje Creativo 🎨, y vendés todo en el Almacén 🧺 para ganar monedas.";
}

function getKimunControlsInfo() {
  return "🎮 Controles básicos:\n• Tocá los elementos del tablero para interactuar.\n• Usá las pestañas de arriba para cambiar entre Naturaleza, Granja y Mercado.\n• Los escenarios en los que no estás quedan congelados en pausa para que juegues sin apuro.\n• El compost ♻️, el humus 🪱 y el abono de conejo 🐰 nutren la huerta y el bosque.";
}

function openKimunModal() {
  hideKimunBubble();
  const modal = document.getElementById("kimun-modal");
  if (!modal) return;
  modal.style.display = "flex";
  showKimunTopic("next");
}

function closeKimunModal() {
  const modal = document.getElementById("kimun-modal");
  if (modal) modal.style.display = "none";
}

// ── MICRO-CONTEXTO EDUCATIVO (1 DATO CURIOSO POR ACCIÓN IMPORTANTE, SIN SERMÓN) ──
const EDU_FACTS = {
  pollination:
    "💡 Dato curioso: Las abejas y polinizadores ayudan a producir cerca del 70% de los cultivos que comemos.",
  tech_recycle:
    "💡 Dato curioso: Una sola pila usada puede contaminar hasta 600.000 litros de agua si llega al río.",
  humus:
    "💡 Dato curioso: Las lombrices transforman restos orgánicos en humus, uno de los abonos más fértiles de la naturaleza.",
  wool:
    "💡 Dato curioso: La esquila se realiza sin lastimar a ovejas ni llamas, y su lana vuelve a crecer cada temporada.",
  sovereignty:
    "💡 Dato curioso: Guardar semillas de tu propia cosecha se llama soberanía alimentaria.",
  fire:
    "💡 Dato curioso: Los bosques nativos de San Luis protegen el suelo, regulan el agua y dan refugio a la fauna autóctona.",
  fish_balance:
    "💡 Dato curioso: Dejar peces reproductores en el dique mantiene el oxígeno y asegura que el cardumen se recupere.",
  value_added:
    "💡 Dato curioso: Transformar frutas en mermelada o lana en tejido se llama valor agregado y multiplica el fruto del trabajo.",
};

function showEduFact(key) {
  if (!state.shownFacts || state.shownFacts.has(key)) return;
  const fact = EDU_FACTS[key];
  if (!fact) return;
  state.shownFacts.add(key);
  setTimeout(() => {
    if (!isPlaying || isAnyModalOpen()) return;
    kimunSpeak(fact, 8000);
  }, 1300);
}

function getKimunSosSteps() {
  const n = state.nature;
  const view = state.currentView;
  const allow = (v) => !window.KimunClassroom || window.KimunClassroom.isViewAllowed(v);
  const steps = [];

  if (view === "nature") {
    if (n.trees.some((t) => t.estado === "fuego")) {
      steps.push({ text: "1. Tocá rápido los árboles con fuego 🔥 en el Bosque para apagarlos." });
    }
    if (n.riverTrash.length > 0 && !n.isRaining) {
      steps.push({ text: `Tocá los ${n.riverTrash.length} residuos flotando en el Río 🌊 para subir la pureza.` });
    }
    if (n.fishes.length > 3 && !n.isRaining) {
      steps.push({ text: "Pescá 1 o 2 peces en el Dique 🐟 (dejando al menos 3) para venderlos." });
    }
    steps.push({ text: "Tocá un polinizador 🐝 o flor cerrada para ganar frutas 🍎 y semillas 🌱." });
    if (allow("farm") && getTrashBagCount() > 0) {
      steps.push({
        text: "Llevá los residuos de tu bolsa 🎒 a Reciclaje en la Granja.",
        btnLabel: "Ir a Granja 🌾",
        fn: () => switchView("farm"),
      });
    }
  } else if (view === "farm") {
    if (state.plots.some((p) => p.estado === "listo")) {
      steps.push({ text: "Cosechá las parcelas brillantes en la Huerta 🥕 para juntar alimentos y semillas." });
    }
    if (state.animals.some((a) => a.hasPoop || a.food < 55 || a.water < 55 || a.clean < 55 || a.wool)) {
      steps.push({ text: "Tocá cada animal del Corral 🐑 para dar agua, cepillar, limpiar estiércol o juntar lana/huevos." });
    }
    if (state.trash || state.trashBag.length > 0) {
      steps.push({ text: "Clasificá el residuo de Reciclaje ♻️ en el tacho correcto para ganar Compost y materiales." });
    }
    if (state.compost > 0 && state.plots.some((p) => p.estado === "vacio")) {
      steps.push({ text: "Tocá una parcela vacía en la Huerta 🌱 para plantar usando 1 semilla + 1 Compost." });
    }
    if (state.wormsReady) {
      steps.push({ text: "Tocá el cajón de la Lombricompostera 🪱 para juntar tu Humus listo." });
    } else if (state.compost > 0) {
      steps.push({ text: "Alimentá a las lombrices con Compost (+30%) o Abono de conejo (+60%)." });
    }
    if (state.monedas >= 10) {
      steps.push({
        text: "Comprá nuevas semillas o más animales en la Tienda 🛒.",
        btnLabel: "Abrir Tienda 🛒",
        fn: () => openShop(),
      });
    }
  } else {
    if (state.lana > 0) {
      steps.push({ text: "Hacé 5 toques en la rueca del Telar 🧶 para transformar lana en hilo." });
    }
    if (state.telar.hilo >= 2) {
      steps.push({ text: "Tocá el botón Tejer en el Telar 🧣 para crear un abrigo." });
    }
    if (state.frutas >= 3 || state.verduras >= 3 || state.cereales >= 2) {
      steps.push({ text: "Tocá los espacios de Procesados 🍯 para hacer mermelada, conserva o harina." });
    }
    if (state.materialReciclado >= 3) {
      steps.push({ text: "Tocá los materiales en Reciclaje Creativo 🎨 para crear una manualidad." });
    }
    if ((state.mercado.customers || []).some((c) => c.state === "waiting")) {
      steps.push({ text: "Tocá a los clientes que esperan en el Almacén 🧺 para vender y ganar monedas." });
    }
    if (window.KimunClassroom && window.KimunClassroom.getPlayMode() === "workshop") {
      steps.push({
        text: "Si te quedaste sin materias primas, pedí un envío fresco desde la Granja 📦.",
        btnLabel: "Recibir insumos 📦",
        fn: () => window.KimunClassroom.requestSoloMarketSupply(),
      });
    } else if (allow("farm")) {
      steps.push({
        text: "Volvé a la Granja 🌾 para cosechar alimentos, esquilar lana o reciclar materiales.",
        btnLabel: "Ir a Granja 🌾",
        fn: () => switchView("farm"),
      });
    }
  }

  return steps.slice(0, 3);
}

function showKimunTopic(topic) {
  const textEl = document.getElementById("kimun-modal-text");
  const actionEl = document.getElementById("kimun-modal-action");
  if (!textEl || !actionEl) return;

  ["next", "place", "controls", "sos"].forEach((t) => {
    const b = document.getElementById(`kimun-opt-${t}`);
    if (b) b.classList.toggle("active", t === topic);
  });

  actionEl.innerHTML = "";
  if (topic === "next") {
    const sug = getKimunSuggestion();
    textEl.textContent = sug.text;
    if (sug.actionLabel && sug.actionFn) {
      const btn = document.createElement("button");
      btn.className = "kimun-quick-btn";
      btn.textContent = sug.actionLabel;
      btn.onclick = () => {
        closeKimunModal();
        sug.actionFn();
      };
      actionEl.appendChild(btn);
    }
  } else if (topic === "sos") {
    textEl.textContent = "🆘 ¡Tranquilo/a! Probá cualquiera de estos 3 pasos concretos ahora mismo:";
    const steps = getKimunSosSteps();
    const ul = document.createElement("ul");
    ul.className = "kimun-sos-list";
    steps.forEach((st, idx) => {
      const li = document.createElement("li");
      li.className = "kimun-sos-item";
      const span = document.createElement("span");
      span.textContent = `${idx + 1}. ${st.text.replace(/^\d+\.\s*/, "")}`;
      li.appendChild(span);
      if (st.btnLabel && st.fn) {
        const b = document.createElement("button");
        b.className = "kimun-quick-btn";
        b.textContent = st.btnLabel;
        b.onclick = () => {
          closeKimunModal();
          st.fn();
        };
        li.appendChild(b);
      }
      ul.appendChild(li);
    });
    actionEl.appendChild(ul);
  } else if (topic === "place") {
    textEl.textContent = getKimunPlaceInfo();
  } else {
    textEl.textContent = getKimunControlsInfo();
  }
  if (window.KimunA11y) {
    const spoken =
      topic === "sos"
        ? `${textEl.textContent} ${getKimunSosSteps().map((s) => s.text).join(". ")}`
        : textEl.textContent;
    window.KimunA11y.onKimunModal(spoken);
  }
}

// ── CAPA 3: TUTORIAL GUIADO CON KIMÜN (5 PASOS) ──
const TUTORIAL_STEPS = [
  {
    step: 1,
    title: "Bienvenida",
    text: "¡Mari mari! Soy Kimün 🦉, tu guía. En 4 pasitos rápidos te muestro cómo cuidar la naturaleza y producir alimentos.",
    primaryLabel: "¡Vamos! 🚀",
  },
  {
    step: 2,
    title: "Naturaleza · El Río",
    text: "Tocá un residuo flotando en el Río 🌊 para sacarlo del agua y guardarlo en tu bolsa 🎒.",
    requiredView: "nature",
  },
  {
    step: 3,
    title: "Granja · El Corral",
    text: "¡Muy bien! Ahora en la Granja, tocá cualquier animal del Corral 🐑 para cuidarlo (darle agua, cepillarlo o alimentarlo).",
    requiredView: "farm",
  },
  {
    step: 4,
    title: "Granja · Reciclaje",
    text: "¡Excelente! Ahora clasificá el residuo de tu bolsa 🎒 tocando el tacho correcto en Reciclaje ♻️. ¡Fijate el dibujito!",
    requiredView: "farm",
  },
  {
    step: 5,
    title: "Mercado y Almacén",
    text: "¡Genial! Ya dominás lo básico. Cuando juntes lana, cosechas o materiales, pasá por el Mercado 🏪 para elaborar y vender en el Almacén 🧺.",
    primaryLabel: "¡Terminar tutorial! 🎉",
  },
];

function startTutorial(manual = false) {
  hideKimunBubble();
  if (!manual) {
    try {
      if (sessionStorage.getItem("kimun_tutorial_seen") === "1") return;
    } catch (_) {}
  }
  state.tutorial.active = true;
  state.tutorial.step = 1;
  state.tutorial.completed = false;
  try {
    sessionStorage.setItem("kimun_tutorial_seen", "1");
  } catch (_) {}
  renderTutorialBar();
  playSound("pop");
}

function renderTutorialBar() {
  const bar = document.getElementById("tutorial-bar");
  if (!bar) return;
  if (!state.tutorial.active || state.tutorial.step < 1 || state.tutorial.step > TUTORIAL_STEPS.length) {
    bar.hidden = true;
    if (window.KimunA11y) window.KimunA11y.onTutorialStep(null);
    return;
  }
  const cfg = TUTORIAL_STEPS[state.tutorial.step - 1];
  const badge = document.getElementById("tutorial-step-badge");
  const title = document.getElementById("tutorial-step-title");
  const text = document.getElementById("tutorial-step-text");
  const primaryBtn = document.getElementById("tutorial-primary-btn");
  const skipBtn = document.getElementById("tutorial-skip-btn");

  if (badge) badge.textContent = `Paso ${cfg.step} de ${TUTORIAL_STEPS.length}`;
  if (title) title.textContent = cfg.title;
  if (text) text.textContent = cfg.text;

  let primaryLabel = cfg.primaryLabel || "";
  if (cfg.requiredView && state.currentView !== cfg.requiredView) {
    primaryLabel =
      cfg.requiredView === "nature"
        ? "Ir a Naturaleza 🏞️"
        : cfg.requiredView === "farm"
          ? "Ir a Granja 🌾"
          : "Ir al Mercado 🏪";
  }

  if (primaryBtn) {
    if (primaryLabel) {
      primaryBtn.textContent = primaryLabel;
      primaryBtn.hidden = false;
    } else {
      primaryBtn.hidden = true;
    }
  }
  if (skipBtn) {
    skipBtn.hidden = cfg.step === TUTORIAL_STEPS.length;
  }
  bar.hidden = false;
  if (window.KimunA11y) window.KimunA11y.onTutorialStep(cfg);
}

function handleTutorialPrimary() {
  if (!state.tutorial.active) return;
  const cfg = TUTORIAL_STEPS[state.tutorial.step - 1];
  if (!cfg) return;

  if (cfg.step === 1) {
    state.tutorial.step = 2;
    if (state.currentView !== "nature") switchView("nature");
    // Garantizamos al menos un residuo visible en el río para que el paso 2 nunca se trabe
    if (state.nature.riverTrash.length === 0 && !state.nature.isRaining) {
      const pick = BASURA_INORGANICA[Math.floor(Math.random() * BASURA_INORGANICA.length)];
      state.nature.riverTrash.push({
        icon: pick.icon,
        tipo: pick.tipo,
        x: N1.x + 120,
        y: N1.y + 130,
        phase: Math.random() * 6,
      });
    }
    renderTutorialBar();
    playSound("pop");
    return;
  }

  if (cfg.requiredView && state.currentView !== cfg.requiredView) {
    switchView(cfg.requiredView);
    renderTutorialBar();
    return;
  }

  if (cfg.step === TUTORIAL_STEPS.length) {
    endTutorial(false);
  }
}

function advanceTutorial(expectedStep) {
  if (!state.tutorial.active || state.tutorial.step !== expectedStep) return;
  state.tutorial.step++;
  if (state.tutorial.step === 3) {
    if (state.currentView !== "farm") switchView("farm");
  } else if (state.tutorial.step === 4) {
    if (state.currentView !== "farm") switchView("farm");
    if (!state.trash) {
      if (state.trashBag.length === 0) {
        collectToTrashBag(BASURA_INORGANICA[Math.floor(Math.random() * BASURA_INORGANICA.length)]);
      }
      nuevoResiduo();
    }
  } else if (state.tutorial.step > TUTORIAL_STEPS.length) {
    endTutorial(false);
    return;
  }
  playSound("success");
  renderTutorialBar();
}

function endTutorial(skipped = false) {
  state.tutorial.active = false;
  state.tutorial.completed = true;
  try {
    sessionStorage.setItem("kimun_tutorial_seen", "1");
  } catch (_) {}
  renderTutorialBar();
  if (!skipped) {
    showToast("🦉 ¡Tutorial completado! Tocá a Kimün cuando necesites ayuda.");
    playSound("success");
  }
}

// ── CAPA 4: MODO GUÍA ON/OFF (AJUSTES + LISTA PROGRESIVA DE TAREAS) ──
const GUIDE_STAGES = [
  {
    name: "Etapa 1 · Primeros pasos",
    tasks: [
      { id: "g_river", view: "nature", label: "Sacá un residuo del río 🌊", check: () => state.progress.riverCleaned >= 1 },
      { id: "g_animal", view: "farm", label: "Cuidá a un animal del corral 🐑", check: () => state.progress.animalsCared >= 1 },
      { id: "g_recycle", view: "farm", label: "Clasificá un residuo en Reciclaje ♻️", check: () => state.progress.recycledCount >= 1 },
      { id: "g_plant", view: "farm", label: "Plantá una semilla en la Huerta 🌱", check: () => state.progress.plantedCount >= 1 },
      { id: "g_harvest", view: "farm", label: "Cosechá un cultivo 🥕", check: () => state.progress.harvests >= 1 },
    ],
  },
  {
    name: "Etapa 2 · Ciclo productivo",
    tasks: [
      { id: "g_poll", view: "nature", label: "Polinizá una flor en Naturaleza 🐝", check: () => state.progress.pollinated >= 1 },
      { id: "g_humus", view: "farm", label: "Juntá Humus de las lombrices 🪱", check: () => state.humus >= 1 || state.achievements.has("closed_cycle") },
      { id: "g_craft", view: "workshop", label: "Elaborá un producto en el Mercado 🍯", check: () => state.progress.processedCount >= 1 || state.progress.wovenCount >= 1 || state.progress.craftsCount >= 1 },
      { id: "g_sell", view: "workshop", label: "Vendé tu primer producto en el Almacén 🧺", check: () => state.productosVendidos >= 1 },
      { id: "g_shop", view: "any", label: "Comprá semillas o un animal en la Tienda 🛒", check: () => state.progress.seedsBought >= 1 || state.animals.some((a) => (a.count || 1) > 1) },
    ],
  },
];

function getActiveGuideStage() {
  const stage1Done = GUIDE_STAGES[0].tasks.every((t) => t.check());
  return stage1Done ? GUIDE_STAGES[1] : GUIDE_STAGES[0];
}

function toggleGuideMode(forceVal) {
  state.guideMode = typeof forceVal === "boolean" ? forceVal : !state.guideMode;
  document.body.classList.toggle("guide-mode-on", state.guideMode);
  const btn = document.getElementById("btn-guide");
  if (btn) {
    btn.innerHTML = state.guideMode
      ? "<span>🦉</span> Modo guía: ON"
      : "<span>🦉</span> Modo guía: OFF";
    btn.classList.toggle("active", state.guideMode);
  }
  state.guideReminderTimer = 0;

  if (state.guideMode) {
    // Marcamos como ya conocidas las tareas que estaban cumplidas antes de encender el modo guía
    GUIDE_STAGES.forEach((st) =>
      st.tasks.forEach((t) => {
        if (t.check()) state.guideCompletedIds.add(t.id);
      }),
    );
    renderGuidePanel();
    const stage = getActiveGuideStage();
    const nextTask = stage.tasks.find((t) => !t.check());
    if (nextTask) {
      kimunSpeak(`¡Modo guía activado! Tu próximo paso: ${nextTask.label}`, 6500);
    } else {
      kimunSpeak("¡Modo guía activado! ¡Ya completaste todas las tareas de la aventura! 🏆", 6500);
    }
  } else {
    const card = document.getElementById("guide-card");
    if (card) card.hidden = true;
  }
}

function renderGuidePanel() {
  const card = document.getElementById("guide-card");
  if (!card) return;
  if (!state.guideMode) {
    card.hidden = true;
    return;
  }

  const stage = getActiveGuideStage();
  let doneCount = 0;
  let newlyCompleted = null;
  let nextPending = null;

  const itemsHTML = stage.tasks
    .map((t) => {
      const isDone = t.check();
      if (isDone) {
        doneCount++;
        if (!state.guideCompletedIds.has(t.id)) {
          state.guideCompletedIds.add(t.id);
          newlyCompleted = t;
        }
      } else if (!nextPending) {
        nextPending = t;
      }
      const cls = isDone ? "done" : nextPending === t ? "next" : "";
      const icon = isDone ? "✅" : nextPending === t ? "👉" : "⬜";
      return `<li class="guide-task-item ${cls}"><span>${icon}</span><span>${t.label}</span></li>`;
    })
    .join("");

  const total = stage.tasks.length;
  const sig = `${stage.name}|${doneCount}|${itemsHTML}`;
  if (card.dataset.sig !== sig || card.hidden) {
    card.innerHTML = `
      <div class="guide-card-header">
        <h3>🦉 Modo guía</h3>
        <span class="guide-progress-pill">${doneCount}/${total}</span>
      </div>
      <p class="guide-stage-label">${stage.name}</p>
      <ul class="guide-task-list">${itemsHTML}</ul>
    `;
    card.dataset.sig = sig;
    card.hidden = false;
  }

  if (newlyCompleted && isPlaying) {
    state.guideReminderTimer = 0;
    if (nextPending) {
      kimunSpeak(`¡Genial, completaste "${newlyCompleted.label}"! Ahora probá: ${nextPending.label}`, 7000);
    } else if (stage === GUIDE_STAGES[1]) {
      kimunSpeak("🏆 ¡Increíble! Completaste todas las metas del Modo guía. ¡Sos un guardián agroecológico!", 8500);
    }
  }
}

function updateGuideProgress(dt) {
  if (!state.guideMode || state.tutorial.active) return;
  state.guideReminderTimer += dt;
  if (state.guideReminderTimer >= 38) {
    state.guideReminderTimer = 0;
    const stage = getActiveGuideStage();
    const nextTask =
      stage.tasks.find((t) => !t.check() && (t.view === state.currentView || t.view === "any")) ||
      stage.tasks.find((t) => !t.check());
    if (nextTask && Date.now() - kimunLastSpokeAt > 15000) {
      kimunSpeak(`Recordatorio suave: ${nextTask.label}`, 6500);
    }
  }
}
let currentMedalFilter = "all";

function checkSeedSovereignty() {
  const totalSeeds = Object.values(state.seeds).reduce((acc, v) => acc + (v || 0), 0);
  if (totalSeeds >= 20) unlockAchievement("food_sovereignty");
}
function markFarmZone(zone) {
  state.progress.farmZonesVisited.add(zone);
  if (state.progress.farmZonesVisited.size >= 4) {
    unlockAchievement("complete_farmer");
  }
}
function checkHappyAnimals() {
  if (
    state.animals.every((a) => a.food >= 90 && a.water >= 90 && a.clean >= 90)
  ) {
    unlockAchievement("happy_animals");
  }
}
function switchMedalFilter(fam) {
  currentMedalFilter = fam;
  renderMedals();
}
function updateMedalBadge() {
  const total = Object.keys(ACHIEVEMENTS).length;
  const el = document.getElementById("s-medals");
  if (el) el.textContent = `${state.achievements.size}/${total}`;
}
function renderMedals() {
  const entries = Object.entries(ACHIEVEMENTS);
  const total = entries.length;
  const unlocked = state.achievements.size;
  const label = document.getElementById("medals-count-label");
  if (label) label.textContent = `🏆 ${unlocked} de ${total} medallas desbloqueadas`;
  const fill = document.getElementById("medals-bar-fill");
  if (fill) fill.style.width = `${Math.round((unlocked / total) * 100)}%`;

  const tabsEl = document.getElementById("medals-tabs");
  if (tabsEl) {
    const allBtn = `<button class="tab-btn ${currentMedalFilter === "all" ? "active" : ""}" onclick="switchMedalFilter('all')">🏆 Todas (${unlocked}/${total})</button>`;
    const famBtns = MEDAL_FAMILIES.map((f) => {
      const fList = entries.filter(([, a]) => a.family === f.id);
      const fDone = fList.filter(([id]) => state.achievements.has(id)).length;
      return `<button class="tab-btn ${currentMedalFilter === f.id ? "active" : ""}" onclick="switchMedalFilter('${f.id}')">${f.icon} ${f.name} (${fDone}/${fList.length})</button>`;
    }).join("");
    tabsEl.innerHTML = allBtn + famBtns;
  }

  const grid = document.getElementById("medals-grid");
  if (!grid) return;

function getMedalProgress(id) {
  const p = state.progress;
  const totalSeeds = Object.values(state.seeds).reduce((acc, v) => acc + (v || 0), 0);
  const trackerCount = ["Venado de las Pampas", "Zorro gris serrano", "Comadreja overa", "Tortuga terrestre argentina"].filter(
    (sp) => state.nature.speciesDiscovered.has(sp),
  ).length;
  const map = {
    pollinator_5: [p.pollinated, 5, "flores"],
    water_guardian: [p.riverCleaned, 20, "residuos"],
    fire_expert: [p.firesOut, 5, "incendios"],
    naturalist: [state.nature.speciesDiscovered.size, state.nature.fauna.length, "fichas"],
    tracker: [trackerCount, 4, "especies"],
    ichthyologist: [p.fishSpeciesCaught.size, 3, "peces"],
    productive_garden: [p.harvests, 10, "cosechas"],
    food_sovereignty: [totalSeeds, 20, "semillas"],
    complete_farmer: [p.farmZonesVisited.size, 4, "zonas"],
    recycler_expert: [p.recycledCount, 10, "residuos"],
    separator: [p.recycledTypes.size, 5, "categorías"],
    recovered_material: [p.materialsEarned, 10, "materiales"],
    complete_recycler: [p.recycledCount, 25, "residuos"],
    artisan: [p.processedCount, 5, "elaborados"],
    weaver: [p.wovenCount, 5, "tejidos"],
    creative_maker: [p.craftsCount, 5, "manualidades"],
    five_sales: [state.productosVendidos, 5, "ventas"],
    ten_sales: [state.productosVendidos, 10, "ventas"],
    twenty_sales: [state.productosVendidos, 20, "ventas"],
    fifty_sales: [state.productosVendidos, 50, "ventas"],
    hundred_coins: [state.monedas, 100, "monedas"],
    rank_emprendedor: [state.mercado.totalSold, 5, "ventas"],
    rank_empresario: [state.mercado.totalSold, 15, "ventas"],
    rank_magnate: [state.mercado.totalSold, 30, "ventas"],
    reinvestment: [p.seedsBought, 10, "semillas"],
  };
  const item = map[id];
  if (!item) return null;
  const cur = Math.min(item[0] || 0, item[1]);
  return { cur, max: item[1], unit: item[2], pct: Math.round((cur / item[1]) * 100) };
}

  const renderCard = ([id, ach]) => {
    const done = state.achievements.has(id);
    const prog = !done ? getMedalProgress(id) : null;
    const progHTML = prog
      ? `<div class="medal-progress-wrap"><div class="medal-progress-track"><div class="medal-progress-fill" style="width:${prog.pct}%"></div></div><span class="medal-progress-text">${prog.cur}/${prog.max} ${prog.unit}</span></div>`
      : "";
    return `<div class="medal-item ${done ? "unlocked" : "locked"}">
      <div class="medal-icon">${done ? ach.icon : "🔒"}</div>
      <div class="medal-info">
        <div class="medal-name">${ach.name}</div>
        <div class="medal-hint">${ach.desc || ""}</div>
        ${progHTML}
      </div>
      <div class="medal-status">${done ? "✅" : ""}</div>
    </div>`;
  };

  if (currentMedalFilter === "all") {
    grid.innerHTML = MEDAL_FAMILIES.map((f) => {
      const fList = entries.filter(([, a]) => a.family === f.id);
      const fDone = fList.filter(([id]) => state.achievements.has(id)).length;
      return `<div class="medal-group-title">${f.icon} ${f.name} (${fDone}/${fList.length})</div>` +
        fList.map(renderCard).join("");
    }).join("");
  } else {
    grid.innerHTML = entries
      .filter(([, a]) => a.family === currentMedalFilter)
      .map(renderCard)
      .join("");
  }
}
function openMedalsModal() {
  renderMedals();
  const modal = document.getElementById("medals-modal");
  if (modal) modal.style.display = "flex";
}
function openFaunaModal(an) {
  const n = state.nature;
  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setTxt("fauna-modal-icon", an.emoji);
  setTxt("fauna-modal-name", an.nombre);
  setTxt("fauna-modal-sci", an.cientifico || "Fauna autóctona de San Luis");
  setTxt("fauna-modal-role", an.rol || "Especie nativa");
  setTxt("fauna-modal-desc", an.dato || an.ficha || an.msg);
  setTxt("fauna-modal-habitat", an.habitat || "📍 Hábitat: Provincia de San Luis.");
  setTxt(
    "fauna-modal-progress",
    `🐾 Fichas descubiertas: ${n.speciesDiscovered.size}/${n.fauna.length}`,
  );
  const modal = document.getElementById("fauna-modal");
  if (modal) modal.style.display = "flex";
  if (window.KimunA11y) window.KimunA11y.onFaunaModal(an);
}
function unlockAchievement(id) {
  if (state.achievements.has(id)) return;
  state.achievements.add(id);
  updateMedalBadge();
  const ach = ACHIEVEMENTS[id];
  if (ach) {
    showToast("🏆 " + ach.icon + " " + ach.name);
    playSound("success");
  }
  const m = document.getElementById("medals-modal");
  if (m && m.style.display === "flex") renderMedals();
}
function getRank() {
  const s = state.mercado.totalSold;
  if (s >= 30) return { icon: "👑", name: "Magnate" };
  if (s >= 15) return { icon: "💼", name: "Empresario" };
  if (s >= 5) return { icon: "🌟", name: "Emprendedor" };
  return { icon: "🌱", name: "Aprendiz" };
}

function showHint(x, y, message) {
  playSound("error");
  ctx.save();
  ctx.font = '700 14px "Outfit", "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", Arial, sans-serif';
  const textW = ctx.measureText(message).width;
  ctx.restore();
  const w = Math.min(W - 40, textW + 36);
  const h = 40;
  const cx = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, x));
  const cy = Math.max(h / 2 + 16, Math.min(H - h / 2 - 16, y - 45));
  state.hints.push({
    x: cx,
    y: cy,
    originX: x,
    originY: y,
    w,
    h,
    message,
    life: 2.5,
    maxLife: 2.5,
  });
  if (state.hints.length > 2) state.hints.shift();
  if (window.KimunA11y) window.KimunA11y.onHint(message);
  if (window.KimunA11y2 && isPlaying) window.KimunA11y2.announce(message, "polite");
}

function drawHints() {
  const hc = isHighContrastMode();
  state.hints.forEach((hint) => {
    const age = hint.maxLife - hint.life;
    // Borde rojo efímero sobre el punto de acción inválida (0.45s)
    if (age < 0.45 && typeof hint.originX === "number") {
      const flashAlpha = Math.max(0, 1 - age / 0.45);
      ctx.save();
      ctx.globalAlpha = flashAlpha;
      ctx.strokeStyle = hc ? "#ff2a2a" : "#ef4444";
      ctx.lineWidth = hc ? 4 : 3.5;
      ctx.beginPath();
      ctx.arc(hint.originX, hint.originY, 22 + age * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    let alpha = 1;
    if (!prefersReducedMotion) {
      if (age < 0.2) alpha = age / 0.2;
      if (hint.life < 0.5) alpha = Math.min(alpha, hint.life / 0.5);
    }
    const shakeX =
      !prefersReducedMotion && age < 0.35
        ? Math.sin(age * 48) * 5 * (1 - age / 0.35)
        : 0;
    const scale = prefersReducedMotion ? 1 : 0.9 + Math.min(1, age / 0.2) * 0.1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(hint.x + shakeX, hint.y);
    ctx.scale(scale, scale);
    if (!hc) {
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      rrect(-hint.w / 2 + 1, -hint.h / 2 + 3, hint.w, hint.h, 20);
      ctx.fill();
    }
    ctx.fillStyle = hc ? "#000000" : "rgba(255, 255, 255, 0.96)";
    rrect(-hint.w / 2, -hint.h / 2, hint.w, hint.h, 20);
    ctx.fill();
    ctx.strokeStyle = hc ? "#ff2a2a" : "#ef4444";
    ctx.lineWidth = hc ? 3.5 : 2.5;
    ctx.stroke();
    ctx.font = '700 14px "Outfit", "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", Arial, sans-serif';
    ctx.fillStyle = hc ? "#ffffff" : "#2b2b3d";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(hint.message, 0, 1);
    ctx.restore();
  });
  ctx.globalAlpha = 1;
}

function renderInventoryModal() {
  const bar = document.getElementById("inv-summary-bar");
  const container = document.getElementById("inv-sections");
  if (!bar || !container) return;

  const rank = getRank();
  const mult = state.mercado.upgraded ? 2 : 1;
  bar.innerHTML =
    `<span>🪙 Monedas: ${state.monedas}</span>` +
    `<span>⭐ Puntos: ${state.puntos}</span>` +
    `<span>${rank.icon} Rango: ${rank.name}</span>` +
    `<span>🎒 Bolsa reciclaje: ${getTrashBagCount()}</span>`;

  const makePills = (items) =>
    `<div class="inv-grid">${items
      .map(
        (it) =>
          `<div class="inv-pill ${it.val <= 0 ? "empty" : ""}"><span>${it.icon} ${it.label}</span><span class="inv-pill-val">${it.valText || `x${it.val}`}</span></div>`,
      )
      .join("")}</div>`;

  const rawItems = [
    { icon: "🍎", label: "Frutas", val: state.frutas },
    { icon: "🥕", label: "Verduras", val: state.verduras },
    { icon: "🌾", label: "Cereales", val: state.cereales },
    { icon: "🧶", label: "Lana", val: state.lana },
    { icon: "🧵", label: "Hilo", val: state.telar.hilo },
    { icon: "♻️", label: "Compost", val: state.compost },
    { icon: "🪱", label: "Humus", val: state.humus },
    { icon: "🐰", label: "Abono conejo", val: state.abonoConejo },
    { icon: "📦", label: "Material", val: state.materialReciclado },
  ];

  const sellItems = MARKET_ITEMS.map((m) => {
    const cnt = getInventory(m.key);
    const price = PRODUCT_INFO[m.key].basePrice * mult;
    return { icon: m.emoji, label: `${m.label} (${price}🪙)`, val: cnt };
  });

  const seedItems = CROPS.map((c) => ({
    icon: c.emoji,
    label: c.name,
    val: state.seeds[c.name] || 0,
  }));

  container.innerHTML =
    `<section class="inv-section"><h3>🌾 Materias primas y abonos</h3>${makePills(rawItems)}</section>` +
    `<section class="inv-section"><h3>🏪 Productos listos para vender</h3>${makePills(sellItems)}</section>` +
    `<section class="inv-section"><h3>🌱 Semillas guardadas</h3>${makePills(seedItems)}</section>`;
}

function openInventoryModal() {
  const accModal = document.getElementById("access-modal");
  if (accModal && accModal.style.display === "flex") accModal.style.display = "none";
  renderInventoryModal();
  const modal = document.getElementById("inventory-modal");
  if (modal) modal.style.display = "flex";
}

const STAT_FIELDS = [
  ["frutas", "s-frutas"],
  ["verduras", "s-verduras"],
  ["cereales", "s-cereales"],
  ["harina", "s-harina"],
  ["compost", "s-compost"],
  ["humus", "s-humus"],
  ["abonoConejo", "s-abono-conejo"],
  ["lana", "s-lana"],
  ["materialReciclado", "s-material"],
  ["monedas", "s-monedas"],
  ["huevos", "s-huevos"],
  ["peces", "s-peces"],
  ["puntos", "s-puntos"],
].map(([key, id]) => [key, document.getElementById(id)]);

function stats() {
  for (const [key, element] of STAT_FIELDS)
    if (element) element.textContent = state[key] ?? 0;
  const seedsSig = CROPS.map((c) => state.seeds[c.name] || 0).join(",");
  const invEl = document.getElementById("seed-inventory");
  const invModalEl = document.getElementById("seed-inventory-modal");
  const needInv = invEl && invEl.dataset.sig !== seedsSig;
  const needModal = invModalEl && invModalEl.dataset.sig !== seedsSig;
  if (needInv || needModal) {
    const seedsHTML = CROPS.map(
      (c) =>
        `<div class="seed-item"><span>${c.emoji} ${c.name}</span><span>x${state.seeds[c.name] || 0}</span></div>`,
    ).join("");
    if (needInv) {
      invEl.innerHTML = seedsHTML;
      invEl.dataset.sig = seedsSig;
    }
    if (needModal) {
      invModalEl.innerHTML = seedsHTML;
      invModalEl.dataset.sig = seedsSig;
    }
  }
  if (state.guideMode) renderGuidePanel();
}
let organicRecycleCounter = 0;
function makeFarmOrganicScrap() {
  const item =
    BASURA_ORGANICA[Math.floor(Math.random() * BASURA_ORGANICA.length)];
  return { icon: item.icon, tipo: item.tipo, fromFarm: true };
}
function collectToTrashBag(item) {
  const copy = { icon: item.icon, tipo: item.tipo };
  if (!state.trash && state.trashBag.length === 0) {
    state.trash = copy;
    state.trashTimer = 0;
  } else {
    state.trashBag.push(copy);
  }
}
function nuevoResiduo() {
  if (state.trashBag.length > 0) {
    // Cada 3 clasificaciones intercalamos un resto orgánico propio de la Granja (sin consumir la bolsa)
    organicRecycleCounter++;
    const nextIsOrganic = state.trashBag[0] && state.trashBag[0].tipo === "organico";
    if (!nextIsOrganic && organicRecycleCounter >= 3) {
      organicRecycleCounter = 0;
      state.trash = makeFarmOrganicScrap();
    } else {
      state.trash = state.trashBag.shift();
      if (state.trash.tipo === "organico") organicRecycleCounter = 0;
    }
  } else {
    // Aunque la bolsa esté vacía, la Granja genera restos orgánicos para clasificar y hacer compost/humus
    organicRecycleCounter = 0;
    state.trash = makeFarmOrganicScrap();
  }
  state.trashTimer = 0;
}
function spawnParticles(x, y, n, emojis) {
  if (prefersReducedMotion) return;
  for (let i = 0; i < n; i++)
    state.particles.push({
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 1.5,
      vy: -1.5 - Math.random() * 1.5,
      life: 1,
      emoji: emojis[Math.floor(Math.random() * emojis.length)],
    });
}
function addWormFood(amount) {
  state.wormFood = Math.min(100, state.wormFood + amount);
  if (state.wormFood >= 100 && !state.wormsReady) {
    state.wormsReady = true;
    decir(
      "¡Las lombrices hicieron Humus! Tocá la lombricompostera 🪱",
      "#8b5a2b",
    );
    playSound("success");
  }
}

let isPlaying = false;
function startGame() {
  isPlaying = true;
  if (window.KimunClassroom) window.KimunClassroom.onSessionStart();
  if (!isMuted) {
    initAudio();
    playSound("success");
  }
  if (
    (window.innerHeight <= 600 || window.innerWidth <= 1024) &&
    document.documentElement.requestFullscreen &&
    !document.fullscreenElement
  ) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
  const s = document.getElementById("start-screen");
  if (document.activeElement && s && s.contains(document.activeElement)) {
    document.activeElement.blur();
  }
  s.style.opacity = "0";
  setTimeout(() => {
    s.style.display = "none";
    resizeCanvas();
    if (!window.KimunClassroom || window.KimunClassroom.getPlayMode() === "full") {
      startTutorial(false);
    }
    if (window.KimunA11y2) window.KimunA11y2.renderAccessibleBoard(true);
  }, 500);
}

// ── LAYOUT GRANJA ──
const GAP = 16;
const PAD = 20;
const COL_LEFT_W = Math.round((1000 - PAD * 2 - GAP) / 2);
const COL_RIGHT_W = 1000 - PAD * 2 - GAP - COL_LEFT_W;
const COL_LEFT_X = PAD;
const COL_RIGHT_X = PAD + COL_LEFT_W + GAP;
const TOTAL_H = 680 - PAD * 2;

const P1 = { x: COL_LEFT_X, y: PAD, w: COL_LEFT_W, h: Math.round((TOTAL_H - GAP) / 2) };
const P3_rec = { x: COL_LEFT_X, y: P1.y + P1.h + GAP, w: COL_LEFT_W, h: P1.h };

const P2 = { x: COL_RIGHT_X, y: PAD, w: COL_RIGHT_W, h: Math.round((TOTAL_H - GAP) * 0.75) };
const P3_lomb = { x: COL_RIGHT_X, y: P2.y + P2.h + GAP, w: COL_RIGHT_W, h: TOTAL_H - P2.h - GAP };

const P4_pol = null;

const A_COL_X = [P1.x + 15, P1.x + 240];
const A_ROW_Y = [P1.y + 46, P1.y + 180];
const A_W = 220, A_H = 125;
const ANIMAL_RECTS = Array.from({ length: 4 }, (_, i) => ({
  x: A_COL_X[i % 2],
  y: A_ROW_Y[Math.floor(i / 2)],
  w: A_W,
  h: A_H,
}));
function animalRect(i) {
  return ANIMAL_RECTS[i];
}

const H_COL_X = [P2.x + 20, P2.x + 170, P2.x + 320];
const H_ROW_Y = [P2.y + 80, P2.y + 170, P2.y + 290, P2.y + 380];
const H_W = 140, H_H = 80;
const PLOT_RECTS = Array.from({ length: 12 }, (_, i) => ({
  x: H_COL_X[i % 3],
  y: H_ROW_Y[Math.floor(i / 3)],
  w: H_W,
  h: H_H,
}));
function plotRect(i) {
  return PLOT_RECTS[i];
}

const BIN_MARGIN = 16, BIN_GAP = 10, B_W = 80;
const B_COL_X = BINS.map(
  (_, i) => P3_rec.x + BIN_MARGIN + (B_W + BIN_GAP) * i,
);
const B_Y = P3_rec.y + 165, B_H = 95;
const BIN_RECTS = BINS.map((_, i) => ({
  x: B_COL_X[i],
  y: B_Y,
  w: B_W,
  h: B_H,
}));
function binRect(i) {
  return BIN_RECTS[i];
}
const TRASH_X = P3_rec.x + P3_rec.w / 2 - 45, TRASH_Y = P3_rec.y + 50;

const BOX_X = P3_lomb.x + 190, BOX_Y = P3_lomb.y + 35;
const BOX_W = P3_lomb.w - 210, BOX_H = 100;

const W1 = { x: 20, y: 20, w: 470, h: 310 };
const W2 = { x: 510, y: 20, w: 470, h: 310 };
const W3 = { x: 20, y: 350, w: 470, h: 310 };
const W4 = { x: 510, y: 350, w: 470, h: 310 };

// Layout de Naturaleza con franja superior de Cielo / Ciclo del Agua
const N_SKY = { x: 20, y: 8, w: 960, h: 40 };
const N1 = { x: 20, y: 66, w: 470, h: 286 };
const N2 = { x: 510, y: 66, w: 470, h: 286 };
const N3 = { x: 20, y: 376, w: 470, h: 288 };
const N4 = { x: 510, y: 376, w: 470, h: 288 };

function drawPanel(p, title, icon, bgColor = "rgba(255, 255, 255, 0.34)", titleWidth = 220) {
  if (isHighContrastMode()) {
    ctx.fillStyle = "#ffffff";
    rrect(p.x, p.y, p.w, p.h, 14);
    ctx.fill();
    ctx.strokeStyle = "#ffe600";
    ctx.lineWidth = 4;
    rrect(p.x, p.y, p.w, p.h, 14);
    ctx.stroke();

    ctx.fillStyle = "#000000";
    rrect(p.x + 15, p.y - 14, titleWidth, 34, 14);
    ctx.fill();
    ctx.strokeStyle = "#ffe600";
    ctx.lineWidth = 3;
    rrect(p.x + 15, p.y - 14, titleWidth, 34, 14);
    ctx.stroke();
    texto(icon + " " + title, p.x + 28, p.y + 8, 17, "#ffe600", "left", "900");
    return;
  }
  if (!pixelSkin) {
    ctx.fillStyle = bgColor;
    rrect(p.x, p.y, p.w, p.h, 16);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 2;
    rrect(p.x, p.y, p.w, p.h, 16);
    ctx.stroke();

    ctx.fillStyle = "rgba(0, 0, 0, 0.08)";
    rrect(p.x + 15, p.y - 12, titleWidth, 34, 17);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    rrect(p.x + 15, p.y - 14, titleWidth, 34, 17);
    ctx.fill();
    texto(icon + " " + title, p.x + 28, p.y + 8, 17, "#2b2b3d", "left", "900");
    return;
  }
  // Panel estilo Pixel Art (marco de madera + cartel pergamino Stardew Valley)
  const px = Math.round(p.x), py = Math.round(p.y), pw = Math.round(p.w), ph = Math.round(p.h);
  ctx.fillStyle = "rgba(59, 35, 20, 0.34)";
  ctx.fillRect(px + 4, py + 4, pw, ph);
  ctx.fillStyle = bgColor;
  ctx.fillRect(px, py, pw, ph);
  // Borde pixelado doble madera
  ctx.strokeStyle = "#5c3314";
  ctx.lineWidth = 3;
  ctx.strokeRect(px + 1.5, py + 1.5, pw - 3, ph - 3);
  ctx.strokeStyle = "rgba(255, 248, 220, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 4, py + 4, pw - 8, ph - 8);
  // Remaches/esquineros pixelados de madera
  ctx.fillStyle = "#8d5524";
  ctx.fillRect(px, py, 6, 6);
  ctx.fillRect(px + pw - 6, py, 6, 6);
  ctx.fillRect(px, py + ph - 6, 6, 6);
  ctx.fillRect(px + pw - 6, py + ph - 6, 6, 6);

  // Cartel de título estilo pergamino pixelado
  const tx = px + 14, ty = py - 15, tw = Math.round(titleWidth), th = 32;
  ctx.fillStyle = "#4a2810";
  ctx.fillRect(tx + 3, ty + 3, tw, th);
  ctx.fillStyle = "#fdf5dc";
  ctx.fillRect(tx, ty, tw, th);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(tx + 2, ty + 2, tw - 4, 3);
  ctx.fillStyle = "#e6cfa0";
  ctx.fillRect(tx + 2, ty + th - 5, tw - 4, 3);
  ctx.strokeStyle = "#5c3314";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(tx + 1, ty + 1, tw - 2, th - 2);
  texto(icon + " " + title, tx + 13, py + 7, 17, "#3e220d", "left", "900");
}

function updateParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.04;
    p.life -= dt * 1.2;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

// Puntos en claros de césped del bosque (siempre en el piso, nunca sobre las copas de los árboles)
const FAUNA_GROUND_SPOTS = [
  { x: 186, y: 526 },
  { x: 320, y: 526 },
  { x: 168, y: 544 },
  { x: 334, y: 544 },
  { x: 132, y: 576 },
  { x: 274, y: 576 },
  { x: 424, y: 574 },
  { x: 145, y: 598 },
  { x: 286, y: 598 },
  { x: 422, y: 598 },
];

function drawPanelHintPill(x, y, w, text) {
  const h = 28;
  if (isHighContrastMode()) {
    ctx.fillStyle = "#000000";
    rrect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = "#ffe600";
    ctx.lineWidth = 2.5;
    rrect(x, y, w, h, 14);
    ctx.stroke();
    texto(text, x + w / 2, y + 18, 11.5, "#ffffff", "center", "800");
    return;
  }
  if (pixelSkin) {
    const px = Math.round(x), py = Math.round(y), pw = Math.round(w);
    ctx.fillStyle = "rgba(59, 35, 20, 0.25)";
    ctx.fillRect(px + 2, py + 2, pw, h);
    ctx.fillStyle = "#fdf5dc";
    ctx.fillRect(px, py, pw, h);
    ctx.strokeStyle = "#5c3314";
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1, py + 1, pw - 2, h - 2);
  } else {
    ctx.fillStyle = "rgba(255, 252, 242, 0.94)";
    rrect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(124, 74, 33, 0.2)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  texto(text, x + w / 2, y + 18, 11.5, "#3e2723", "center", "800");
}

function relocateFaunaAnimal(an) {
  if (an.flying) return;
  const n = state.nature;
  if (an.perched) {
    // La lechucita serrana se posa en las copas de distintos árboles sanos
    const healthyIndices = n.trees
      .map((t, idx) => (t.estado === "sano" ? idx : -1))
      .filter((idx) => idx !== -1);
    if (healthyIndices.length === 0) return;
    const otherIndices = healthyIndices.filter((idx) => idx !== an.treeIdx);
    const pool = otherIndices.length > 0 ? otherIndices : healthyIndices;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    an.treeIdx = picked;
    an.x = n.trees[picked].x;
    an.y = n.trees[picked].y - 18;
    an.facing = Math.random() < 0.5 ? 1 : -1;
    an.fade = 0.15;
    return;
  }

  const candidates = FAUNA_GROUND_SPOTS.filter((sp) => {
    const farFromSelf = Math.hypot(sp.x - an.x, sp.y - an.y) > 22;
    const farFromOthers = !n.fauna.some(
      (other) => other !== an && !other.perched && Math.hypot(sp.x - other.x, sp.y - other.y) < 42,
    );
    const farFromTrees = !n.trees.some(
      (t) => Math.hypot(sp.x - t.x, sp.y - t.y) < 46,
    );
    const farFromFire = !n.trees.some(
      (t) => t.estado === "fuego" && Math.hypot(sp.x - t.x, sp.y - t.y) < 58,
    );
    const farFromTrash = !n.forestTrash.some(
      (ft) => Math.hypot(sp.x - ft.x, sp.y - ft.y) < 26,
    );
    return farFromSelf && farFromOthers && farFromTrees && farFromFire && farFromTrash;
  });

  const pool = candidates.length > 0 ? candidates : FAUNA_GROUND_SPOTS;
  const sp = pool[Math.floor(Math.random() * pool.length)];
  an.x = sp.x;
  an.y = sp.y;
  an.facing = Math.random() < 0.5 ? 1 : -1;
  an.fade = 0.15;
}

function triggerNatureRain() {
  const n = state.nature;
  const hasActiveFire = n.trees.some((t) => t.estado === "fuego");
  const totalTrash = n.riverTrash.length + n.forestTrash.length;
  const isCleanRain = n.riverPurity >= 60 && !hasActiveFire && totalTrash <= 2;

  n.cloudFill = 0;
  n.isRaining = true;
  n.rainDuration = 11;
  n.rainTimer = n.rainDuration;
  n.rainType = isCleanRain ? "clean" : "dirty";

  // La lluvia apaga automáticamente cualquier foco de incendio activo
  let extinguished = 0;
  n.trees.forEach((t) => {
    if (t.estado === "fuego") {
      t.estado = "sano";
      t.fireTimer = 0;
      extinguished++;
      spawnParticles(t.x, t.y, 7, ["🌧️", "💧", "🌲"]);
    }
  });

  playSound("rain");
  spawnParticles(W / 2, N_SKY.y + N_SKY.h, 10, isCleanRain ? ["🌧️", "💧", "✨"] : ["⛈️", "💧"]);

  // Conexión puntual con la Huerta (sin simulación en segundo plano)
  if (isCleanRain) {
    unlockAchievement("water_cycle");
    state.puntos += 15;
    const growingPlots = state.plots.filter((p) => p.estado === "creciendo");
    if (growingPlots.length > 0) {
      growingPlots.forEach((p) => {
        p.agua = 1;
        p.growth = Math.min(1, p.growth + 0.15);
        if (p.growth >= 1) p.estado = "listo";
      });
      state.farmRainNotice = "clean_watered";
    } else {
      state.soilMoistureCharges = Math.max(state.soilMoistureCharges, 3);
      state.farmRainNotice = "clean_moist";
    }
    decir(
      extinguished > 0
        ? "🌧️ ¡Lluvia limpia! Apagó el fuego, recarga el dique y regó tu huerta. ⚠️ ¡No te acerques a la orilla!"
        : "🌧️ ¡Lluvia limpia! Recarga el dique y deja regada tu huerta. ⚠️ Con crecida no te acerques a la orilla.",
      "#4fc3f7",
      5500,
      { speak: true },
    );
    stats();
  } else {
    state.farmRainNotice = "dirty";
    decir(
      "⛈️ ¡Lluvia sucia! Había contaminación o fuego. Limpiá el río y el bosque para que la próxima riegue tu huerta.",
      "#ffb040",
      5500,
      { speak: true },
    );
  }
}

function updateNature(dt) {
  const n = state.nature;
  // Regla de oro: el ciclo y toda la vista de Naturaleza corren SOLO mientras estás mirando Naturaleza
  if (state.currentView !== "nature") return;

  // 0. Ciclo del Agua: evaporación → nube → lluvia limpia/sucia
  const healthyTreesCount = n.trees.filter((t) => t.estado === "sano").length;
  const burningTreesCount = n.trees.filter((t) => t.estado === "fuego").length;
  const burntTreesCount = n.trees.filter((t) => t.estado === "quemado").length;

  if (n.isRaining) {
    n.rainTimer -= dt;
    // Animación de gotas
    if (!prefersReducedMotion) {
      n.rainDrops.forEach((drop) => {
        drop.y += drop.speed * dt;
        drop.x -= drop.speed * 0.16 * dt;
        if (drop.y > H - 14) {
          drop.y = N_SKY.y + N_SKY.h;
          drop.x = 20 + Math.random() * 980;
        }
        if (drop.x < 18) drop.x = 978;
      });
    }
    // Efecto continuo de la lluvia sobre el agua y el bosque
    if (n.rainType === "clean") {
      n.riverPurity = Math.min(100, n.riverPurity + 1.4 * dt);
      n.oxygen = Math.min(100, n.oxygen + 1.8 * dt);
    } else {
      n.riverPurity = Math.max(15, n.riverPurity - 1.2 * dt);
      n.oxygen = Math.max(15, n.oxygen - 1.5 * dt);
    }
    // Apaga cualquier foco de incendio mientras llueve
    n.trees.forEach((t) => {
      if (t.estado === "fuego") {
        t.estado = "sano";
        t.fireTimer = 0;
        spawnParticles(t.x, t.y, 5, ["💧", "🌲"]);
      }
    });

    if (n.rainTimer <= 0) {
      n.isRaining = false;
      n.rainTimer = 0;
      decir(
        "☀️ ¡Escampó y bajó la crecida! Ya podés acercarte de nuevo al río y al dique.",
        "#9be08a",
        4500,
        { speak: true },
      );
    }
  } else {
    // Aportes (ritmo ~65s en ecosistema sano)
    const waterQuality = ((n.riverPurity + n.oxygen) / 2) / 100;
    const forestHealth = healthyTreesCount / n.trees.length;
    const livingSoilBonus = state.compost > 0 || state.humus > 0 ? 0.15 : 0;

    const aportes = 0.35 + waterQuality * 0.60 + forestHealth * 0.45 + livingSoilBonus;
    // Frenos
    const frenos =
      n.riverTrash.length * 0.16 +
      n.forestTrash.length * 0.08 +
      burningTreesCount * 0.20 +
      burntTreesCount * 0.04;

    n.cloudRate = Math.max(0.08, Math.min(1.55, aportes - frenos));
    n.cloudFill = Math.min(100, n.cloudFill + n.cloudRate * dt);

    if (n.cloudFill >= 100) {
      triggerNatureRain();
    }
  }

  const pace = window.KimunClassroom
    ? window.KimunClassroom.getPaceProfile()
    : { riverDirt: 1, fishRepro: 1, fireRate: 1 };

  // 1. Río: aparición y movimiento de residuos flotantes (pausados nuevos residuos/castigos durante la crecida)
  if (!n.isRaining) {
    n.riverSpawnTimer -= dt * pace.riverDirt;
    if (n.riverSpawnTimer <= 0 && n.riverTrash.length < 4) {
      const b = BASURA_INORGANICA[Math.floor(Math.random() * BASURA_INORGANICA.length)];
      n.riverTrash.push({
        icon: b.icon,
        tipo: b.tipo,
        x: N1.x + 42,
        y: N1.y + 108 + Math.random() * 82,
        vx: 22 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
      });
      n.riverSpawnTimer = 3.2 + Math.random() * 2.5;
    }
  }

  const riverSpeedMult = n.isRaining ? 1.8 : 1;
  for (let i = n.riverTrash.length - 1; i >= 0; i--) {
    const item = n.riverTrash[i];
    item.x += item.vx * riverSpeedMult * dt;
    if (item.x > N1.x + N1.w - 42) {
      item.x = N1.x + 42;
      if (!n.isRaining) {
        n.riverPurity = Math.max(10, n.riverPurity - 3);
      }
    }
  }

  if (!n.isRaining) {
    if (n.riverTrash.length > 0) {
      n.riverPurity = Math.max(
        15,
        n.riverPurity - n.riverTrash.length * 0.55 * dt,
      );
    } else {
      n.riverPurity = Math.min(100, n.riverPurity + 1.2 * dt);
    }
  }
  if (state.progress && n.riverPurity > (state.progress.maxRiverPurity || 0)) {
    state.progress.maxRiverPurity = n.riverPurity;
  }

  // 2. Dique: nado de peces, balance de oxígeno y reproducción
  const minX = N2.x + 42,
    maxX = N2.x + N2.w - 42;
  n.fishes.forEach((f) => {
    f.x += f.vx * dt;
    if (f.x < minX) {
      f.x = minX;
      f.vx = Math.abs(f.vx);
    } else if (f.x > maxX) {
      f.x = maxX;
      f.vx = -Math.abs(f.vx);
    }
  });

  if (!n.isRaining) {
    const targetOxygen = Math.min(
      100,
      Math.max(15, (n.fishes.length / 10) * 55 + (n.riverPurity / 100) * 45),
    );
    n.oxygen += (targetOxygen - n.oxygen) * Math.min(1, dt * 1.5);
  }
  if (n.fishes.length >= 7 && n.oxygen >= 90) {
    unlockAchievement("dam_balance");
  }

  if (n.fishes.length < 15 && n.fishes.length >= 1) {
    const baseRepro = n.riverPurity >= 65 ? 0.22 : n.riverPurity >= 40 ? 0.12 : 0.06;
    // Crecimiento poblacional ágil: más lento por debajo de 10 y bien rápido de 10 a 15
    const popMult = n.fishes.length >= 10 ? 2.1 : n.fishes.length <= 5 ? 0.65 : 0.9;
    const reproSpeed = baseRepro * popMult * pace.fishRepro;
    n.fishSpawnProgress += reproSpeed * dt;
    if (n.fishSpawnProgress >= 1) {
      n.fishSpawnProgress = 0;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const sp = FISH_SPECIES[Math.floor(Math.random() * FISH_SPECIES.length)];
      n.fishes.push({
        x: N2.x + 65 + Math.random() * (N2.w - 130),
        y: N2.y + 104 + Math.random() * 102,
        vx: dir * (20 + Math.random() * 15),
        nombre: sp.nombre,
        emoji: sp.emoji,
        sprite: sp.sprite,
        sx: sp.sx,
        sy: sp.sy,
        size: sp.baseSize + Math.floor(Math.random() * 4) - 1,
        phase: Math.random() * Math.PI * 2,
      });
    }
  } else {
    n.fishSpawnProgress = 0;
  }

  // 3. Bosque: incendios (no se prenden focos nuevos mientras llueve) y residuos en los claros
  if (!n.isRaining) {
    const healthyTrees = n.trees.filter((t) => t.estado === "sano");
    n.fireSpawnTimer -= dt * pace.fireRate;
    if (n.fireSpawnTimer <= 0) {
      if (burningTreesCount === 0 && healthyTrees.length > 0) {
        const chosen = healthyTrees[Math.floor(Math.random() * healthyTrees.length)];
        chosen.estado = "fuego";
        chosen.fireTimer = 14;
        decir("🔥 ¡Cuidado! Apareció un foco de incendio en el bosque. ¡Tocalo para apagarlo!", "#ffb040");
      }
      n.fireSpawnTimer = 11 + Math.random() * 6;
    }

    n.trees.forEach((t) => {
      if (t.estado === "fuego") {
        t.fireTimer -= dt;
        if (t.fireTimer <= 0) {
          t.estado = "quemado";
          t.fireTimer = 0;
          state.puntos = Math.max(0, state.puntos - 5);
          playSound("error");
          decir(
            "🪵 Un árbol se quemó… Tocalo para replantarlo con Compost ♻️ o Humus 🪱.",
            "#ff6b6b",
            5000,
            { speak: true },
          );
          stats();
        }
      }
    });
  }

  // Claros de césped entre las arboledas (nunca encima de los árboles)
  const FOREST_SPOTS = [
    { x: 186, y: 534 },
    { x: 320, y: 534 },
    { x: 145, y: 596 },
    { x: 286, y: 596 },
    { x: 422, y: 596 },
  ];
  n.forestSpawnTimer -= dt;
  if (n.forestSpawnTimer <= 0 && n.forestTrash.length < 3) {
    const freeSpots = FOREST_SPOTS.filter(
      (sp) =>
        !n.forestTrash.some((ft) => Math.hypot(ft.x - sp.x, ft.y - sp.y) < 25) &&
        !n.trees.some((t) => Math.hypot(t.x - sp.x, t.y - sp.y) < 38),
    );
    if (freeSpots.length > 0) {
      const sp = freeSpots[Math.floor(Math.random() * freeSpots.length)];
      const b = BASURA_INORGANICA[Math.floor(Math.random() * BASURA_INORGANICA.length)];
      n.forestTrash.push({
        icon: b.icon,
        tipo: b.tipo,
        x: sp.x,
        y: sp.y,
      });
    }
    n.forestSpawnTimer = 4 + Math.random() * 3;
  }

  // 3b. Fauna autóctona del bosque: recorre claros seguros y el cóndor planea sobre las copas
  n.fauna.forEach((an) => {
    an.fade = Math.min(1, an.fade + dt * 2.5);
    if (an.flying) {
      an.x += (an.vx || 24) * dt;
      const minFx = N3.x + 48;
      const maxFx = N3.x + N3.w - 48;
      if (an.x < minFx) {
        an.x = minFx;
        an.vx = Math.abs(an.vx || 24);
      } else if (an.x > maxFx) {
        an.x = maxFx;
        an.vx = -Math.abs(an.vx || 24);
      }
      an.facing = an.vx >= 0 ? -1 : 1;
      return;
    }
    an.moveTimer -= dt;

    const nearFire = n.trees.some(
      (t) => t.estado === "fuego" && Math.hypot(t.x - an.x, t.y - an.y) < 55,
    );
    const badPerch =
      an.perched &&
      (!n.trees[an.treeIdx] || n.trees[an.treeIdx].estado !== "sano");

    if (an.moveTimer <= 0 || nearFire || badPerch) {
      relocateFaunaAnimal(an);
      an.moveTimer = 7 + Math.random() * 6;
    }
  });

  // 4. Polinizadores y Flores (en cuadrante N4)
  state.flowers.forEach((f) => {
    if (f.estado === "fruto") {
      f.timer -= dt;
      if (f.timer <= 0) f.estado = "cerrada";
    }
  });

  const pMinX = N4.x + 35,
    pMaxX = N4.x + N4.w - 35,
    pMinY = N4.y + 72,
    pMaxY = N4.y + N4.h - 44;

  state.pollinators.forEach((p) => {
    if (p.target !== null) {
      const f = state.flowers[p.target];
      if (!f || f.estado !== "cerrada") {
        p.target = null;
        return;
      }
      const tx = f.x,
        ty = f.y - 22;
      const dx = tx - p.x,
        dy = ty - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 16) {
        f.estado = "fruto";
        f.timer = 10;
        p.target = null;
        state.frutas += 1;
        state.puntos += 10;
        state.progress.pollinated++;
        if (state.progress.pollinated >= 5) unlockAchievement("pollinator_5");
        spawnParticles(f.x, f.y - 24, 8, [f.emoji, "🍎", "✨", "🐝"]);
        playSound("success");
        if (Math.random() < 0.45) {
          const rc = CROPS[Math.floor(Math.random() * CROPS.length)];
          state.seeds[rc.name] = (state.seeds[rc.name] || 0) + 1;
          checkSeedSovereignty();
          decir(`🐝 ¡Flor polinizada! +1 🍎 Fruta y +1 semilla de ${rc.name} ${rc.emoji}`);
        } else {
          decir("🐝 ¡Flor polinizada! +1 🍎 Fruta silvestre para la Granja o el Mercado.");
        }
        stats();
      } else {
        p.x += (dx / dist) * p.speed * 1.45 * dt;
        p.y += (dy / dist) * p.speed * 1.45 * dt;
      }
    } else {
      p.angle += (Math.random() - 0.5) * 1.4 * dt;
      p.x += Math.cos(p.angle) * p.speed * 0.45 * dt;
      p.y += Math.sin(p.angle) * p.speed * 0.45 * dt;
      if (p.x < pMinX) { p.x = pMinX; p.angle = Math.PI - p.angle; }
      if (p.x > pMaxX) { p.x = pMaxX; p.angle = Math.PI - p.angle; }
      if (p.y < pMinY) { p.y = pMinY; p.angle = -p.angle; }
      if (p.y > pMaxY) { p.y = pMaxY; p.angle = -p.angle; }
    }
  });
}

function isAnyModalOpen() {
  const modalIds = [
    "about-modal",
    "access-modal",
    "kimun-modal",
    "shop-modal",
    "seeds-modal",
    "fauna-modal",
    "medals-modal",
    "report-modal",
    "inventory-modal",
  ];
  return modalIds.some((id) => {
    const el = document.getElementById(id);
    return el && el.style.display === "flex";
  });
}

function update(dt) {
  if (!isPlaying || document.hidden || isAnyModalOpen()) return;
  if (window.KimunClassroom && window.KimunClassroom.isPaused()) return;
  if (window.KimunClassroom) window.KimunClassroom.tick(dt);
  if (window.KimunA11y2) dt *= window.KimunA11y2.getTimeScale();
  state.time += dt;
  if (state.guideMode) updateGuideProgress(dt);

  for (let i = state.hints.length - 1; i >= 0; i--) {
    state.hints[i].life -= dt;
    state.hints[i].y -= 15 * dt;
    if (state.hints[i].life <= 0) state.hints.splice(i, 1);
  }

  // Regla de oro: corre únicamente la simulación de la vista activa
  if (state.currentView === "nature") {
    updateNature(dt);
    updateParticles(dt);
    return;
  }

  if (state.currentView === "workshop") {
    updateWorkshop(dt);
    return;
  }

  // Vista activa: Granja
  if (state.selectingSeedFor !== null) return;

  const farmPace = window.KimunClassroom
    ? window.KimunClassroom.getPaceProfile()
    : { animalDrain: 1, cropGrow: 1 };

  state.animals.forEach((a) => {
    a.food = Math.max(0, a.food - 0.6 * farmPace.animalDrain * dt);
    a.water = Math.max(0, a.water - 0.75 * farmPace.animalDrain * dt);
    if (a.hasPoop) a.clean = Math.max(0, a.clean - 1.2 * farmPace.animalDrain * dt);
    else a.clean = Math.max(0, a.clean - 0.42 * farmPace.animalDrain * dt);
    if (a.shake > 0) a.shake = Math.max(0, a.shake - dt);
    if (a.poopTimer > 0) {
      a.poopTimer -= dt;
      if (a.poopTimer <= 0) a.hasPoop = true;
    }
    if (a.woolTimer > 0) {
      a.woolTimer -= dt;
      if (a.woolTimer <= 0) a.wool = true;
    }
  });
  if (state.binShake) {
    state.binShake = state.binShake.map((s) => Math.max(0, s - dt * 2));
  }
  state.plots.forEach((p) => {
    if (p.shake > 0) p.shake = Math.max(0, p.shake - dt * 2);
    if (p.estado !== "creciendo" || !p.crop) return;
    p.agua = Math.max(0, p.agua - 0.06 * farmPace.animalDrain * dt);
    if (p.agua > 0) p.growth += (0.055 / p.crop.time) * farmPace.cropGrow * dt;
    if (p.growth >= 1) {
      p.growth = 1;
      p.estado = "listo";
    }
  });
  if (!state.trash && state.trashTimer > 0) {
    state.trashTimer -= dt;
    if (state.trashTimer <= 0) nuevoResiduo();
  }
  state.wormDebris.forEach((d) => {
    d.timer -= dt;
    if (d.timer <= 0) {
      d.x = 0.15 + Math.random() * 0.7;
      d.y = 0.15 + Math.random() * 0.7;
      d.rot = (Math.random() - 0.5) * Math.PI;
      d.timer = 3 + Math.random() * 4;
    }
  });

  state.worms.forEach((w) => {
    w.timer -= dt;
    if (w.timer <= 0) {
      w.x = BOX_X + 16 + Math.random() * (BOX_W - 32);
      w.y = BOX_Y + 14 + Math.random() * (BOX_H - 28);
      w.angle = Math.random() * Math.PI * 2;
      w.timer = 2 + Math.random() * 4 + 3 + Math.random() * 3;
    }
    w.angle += (Math.random() - 0.5) * 0.5;
    w.x += Math.cos(w.angle) * w.speed * dt;
    w.y += Math.sin(w.angle) * w.speed * dt;
    const minX = BOX_X + 16,
      maxX = BOX_X + BOX_W - 16,
      minY = BOX_Y + 14,
      maxY = BOX_Y + BOX_H - 14;
    if (w.x < minX) { w.x = minX; w.angle = Math.PI - w.angle; }
    if (w.x > maxX) { w.x = maxX; w.angle = Math.PI - w.angle; }
    if (w.y < minY) { w.y = minY; w.angle = -w.angle; }
    if (w.y > maxY) { w.y = maxY; w.angle = -w.angle; }
  });
  updateParticles(dt);
}

function updateWorkshop(dt) {
  if (state.telar.spin > 0) {
    state.telar.wheelAngle += dt * 5;
  }
  updateMarket(dt);
  if (state.lastSale) {
    state.lastSale.timer -= dt;
    if (state.lastSale.timer <= 0) state.lastSale = null;
  }
  updateParticles(dt);
}

const CUSTOMER_EMOJIS = [
  "🧑‍🦰", "👩", "🧔", "👦", "👧", "👨‍🦱", "🧕", "👴", "👵",
];
const PRODUCT_INFO = {
  tejido: { emoji: "🧣", basePrice: 30, label: "Tejido" },
  huevo: { emoji: "🥚", basePrice: 20, label: "Huevos" },
  pescado: { emoji: "🐟", basePrice: 24, label: "Pescado" },
  mermelada: { emoji: "🍯", basePrice: 25, label: "Mermelada" },
  conserva: { emoji: "🥫", basePrice: 25, label: "Conserva" },
  harina: { emoji: "🥖", basePrice: 40, label: "Harina" },
  manualidad: { emoji: "🎨", basePrice: 20, label: "Manualidad" },
  humus: { emoji: "🪱", basePrice: 15, label: "Humus" },
  abonoConejo: { emoji: "🐰", basePrice: 28, label: "Abono conejo" },
  frutaFresca: { emoji: "🍎", basePrice: 6, label: "Fruta fresca" },
  verduraFresca: { emoji: "🥕", basePrice: 7, label: "Verdura fresca" },
};
const MARKET_ITEMS = [
  // Alimentos frescos (huerta, corral y dique)
  { key: "frutaFresca", emoji: "🍎", label: "Fruta fresca" },
  { key: "verduraFresca", emoji: "🥕", label: "Verdura fresca" },
  { key: "huevo", emoji: "🥚", label: "Huevos" },
  { key: "pescado", emoji: "🐟", label: "Pescados" },
  // Alimentos elaborados (valor agregado)
  { key: "mermelada", emoji: "🍯", label: "Mermeladas" },
  { key: "conserva", emoji: "🥫", label: "Conservas" },
  { key: "harina", emoji: "🥖", label: "Harina" },
  // Artesanías (reciclaje creativo y telar)
  { key: "manualidad", emoji: "🎨", label: "Manualidades" },
  { key: "tejido", emoji: "🧣", label: "Tejidos" },
  // Abonos para la tierra
  { key: "humus", emoji: "🪱", label: "Humus" },
  { key: "abonoConejo", emoji: "🐰", label: "Abono conejo" },
];

function getInventory(type) {
  if (type === "tejido") return state.telar.tejido;
  if (type === "huevo") return state.huevos;
  if (type === "pescado") return state.peces;
  if (type === "mermelada") return state.conservas.mermelada;
  if (type === "conserva") return state.conservas.conserva;
  if (type === "harina") return state.harina;
  if (type === "manualidad") return state.creativo.manualidad;
  if (type === "humus") return state.humus;
  if (type === "abonoConejo") return state.abonoConejo;
  if (type === "frutaFresca") return state.frutas;
  if (type === "verduraFresca") return state.verduras;
  return 0;
}
function decInventory(type) {
  if (type === "tejido") state.telar.tejido--;
  if (type === "huevo") state.huevos--;
  if (type === "pescado") state.peces--;
  if (type === "mermelada") state.conservas.mermelada--;
  if (type === "conserva") state.conservas.conserva--;
  if (type === "harina") state.harina--;
  if (type === "manualidad") state.creativo.manualidad--;
  if (type === "humus") state.humus--;
  if (type === "abonoConejo") state.abonoConejo--;
  if (type === "frutaFresca") state.frutas = Math.max(0, state.frutas - 1);
  if (type === "verduraFresca") state.verduras = Math.max(0, state.verduras - 1);
}

const availableProducts = [];
const CUSTOMER_SLOT_Y = [W4.y + 174, W4.y + 244];

function updateMarket(dt) {
  const m = state.mercado;
  m.spawnTimer -= dt;

  const elaboratedProducts = [];
  const freshProducts = [];
  if (state.telar.tejido > 0) elaboratedProducts.push("tejido");
  if (state.huevos > 0) elaboratedProducts.push("huevo");
  if (state.peces > 0) elaboratedProducts.push("pescado");
  if (state.conservas.mermelada > 0) elaboratedProducts.push("mermelada");
  if (state.conservas.conserva > 0) elaboratedProducts.push("conserva");
  if (state.harina > 0) elaboratedProducts.push("harina");
  if (state.creativo.manualidad > 0) elaboratedProducts.push("manualidad");
  if (state.humus > 0) elaboratedProducts.push("humus");
  if (state.abonoConejo > 0) elaboratedProducts.push("abonoConejo");
  if (state.frutas > 0) freshProducts.push("frutaFresca");
  if (state.verduras > 0) freshProducts.push("verduraFresca");

  availableProducts.length = 0;
  availableProducts.push(...elaboratedProducts, ...freshProducts);

  let waitingCount = 0, usedSlot0 = false, usedSlot1 = false, otherWantsFresh = false;
  for (const customer of m.customers) {
    if (customer.state === "waiting" || customer.state === "walking_in") {
      waitingCount++;
      if (customer.wants === "frutaFresca" || customer.wants === "verduraFresca") {
        otherWantsFresh = true;
      }
    }
    if (customer.slot === 0) usedSlot0 = true;
    if (customer.slot === 1) usedSlot1 = true;
  }
  const freeSlot = !usedSlot0 ? 0 : !usedSlot1 ? 1 : -1;

  if (
    m.spawnTimer <= 0 &&
    availableProducts.length > 0 &&
    waitingCount < 2 &&
    freeSlot !== -1
  ) {
    let pool = availableProducts;
    if (elaboratedProducts.length > 0 && freshProducts.length > 0) {
      pool = otherWantsFresh || Math.random() < 0.75 ? elaboratedProducts : freshProducts;
    } else if (elaboratedProducts.length > 0) {
      pool = elaboratedProducts;
    } else {
      pool = freshProducts;
    }
    m.customers.push({
      emoji:
        CUSTOMER_EMOJIS[Math.floor(Math.random() * CUSTOMER_EMOJIS.length)],
      avatar:
        ROBLOX_AVATARS[Math.floor(Math.random() * ROBLOX_AVATARS.length)],
      wants: pool[Math.floor(Math.random() * pool.length)],
      x: W4.x + W4.w + 30,
      y: CUSTOMER_SLOT_Y[freeSlot],
      slot: freeSlot,
      state: "walking_in",
      targetX: W4.x + 348,
      bob: Math.random() * 6,
    });
    m.spawnTimer = 3.5 + Math.random() * 2;
  }

  for (let i = m.customers.length - 1; i >= 0; i--) {
    const customer = m.customers[i];
    if (customer.shake > 0) customer.shake = Math.max(0, customer.shake - dt * 2);
    customer.bob += dt * 3;
    if (customer.state === "walking_in") {
      customer.x += (customer.targetX - customer.x) * Math.min(1, dt * 3.8);
      if (Math.abs(customer.x - customer.targetX) < 4) {
        customer.x = customer.targetX;
        customer.state = "waiting";
      }
    } else if (customer.state === "walking_out") {
      customer.x += 170 * dt;
      if (customer.x > W4.x + W4.w + 45) m.customers.splice(i, 1);
    }
  }
}

function serveCustomer(customer) {
  if (!customer || customer.state !== "waiting") return;
  const type = customer.wants;
  if (getInventory(type) <= 0) {
    customer.shake = 0.5;
    showHint(
      customer.x,
      customer.y - 20,
      `Te falta ${PRODUCT_INFO[type].label} ${PRODUCT_INFO[type].emoji}`,
    );
    registerKimunError("marketNoProduct");
    return;
  }
  resetKimunError("marketNoProduct");
  const info = PRODUCT_INFO[type];
  const earned = info.basePrice * (state.mercado.upgraded ? 2 : 1);

  decInventory(type);
  state.monedas += earned;
  state.puntos += 10;
  state.mercado.totalSold++;
  state.productosVendidos++;
  if (state.progress && state.progress.soldByProduct) {
    state.progress.soldByProduct[type] = (state.progress.soldByProduct[type] || 0) + 1;
  }

  customer.state = "walking_out";
  customer.happy = true;

  spawnParticles(customer.x, customer.y - 20, 12, ["🪙", "✨", "🌟", "💰"]);
  state.lastSale = {
    product: info.label,
    emoji: info.emoji,
    earned: earned,
    timer: 4,
  };

  decir(`¡Vendiste 1 ${info.label}! +${earned}🪙`, "#f0e68c");
  playSound("coin");

  if (state.productosVendidos >= 1) {
    unlockAchievement("first_sale");
    unlockAchievement("rank_aprendiz");
  }
  if (type === "frutaFresca" || type === "verduraFresca") {
    unlockAchievement("first_fresh_sale");
  }
  if (state.progress && state.progress.soldByProduct) {
    const sb = state.progress.soldByProduct;
    if (
      (sb.frutaFresca > 0 && sb.mermelada > 0) ||
      (sb.verduraFresca > 0 && sb.conserva > 0)
    ) {
      unlockAchievement("fresh_vs_processed");
    }
  }
  if (state.productosVendidos >= 5) {
    unlockAchievement("five_sales");
    unlockAchievement("rank_emprendedor");
  }
  if (state.productosVendidos >= 10) unlockAchievement("ten_sales");
  if (state.productosVendidos >= 15) unlockAchievement("rank_empresario");
  if (state.productosVendidos >= 20) unlockAchievement("twenty_sales");
  if (state.productosVendidos >= 30) unlockAchievement("rank_magnate");
  if (state.productosVendidos >= 50) unlockAchievement("fifty_sales");
  if (state.monedas >= 100) unlockAchievement("hundred_coins");
  stats();
}

const naturePanelLeft = `
  <div class="info-card"><h3>☀️ Ciclo del Agua y Río</h3><p>El agua limpia y los árboles sanos llenan la <span class="highlight">nube ☁️</span>. Al 100% llueve, apaga incendios y <span class="highlight">riega tu huerta</span>.</p><p>Sacá los residuos del río hacia tu <span class="highlight">bolsa 🎒</span>. Con lluvia fuerte, ¡no te acerques a la orilla!</p></div>
  <div class="info-card"><h3>🌲 El Bosque</h3><p>Tocá rápido los <span class="highlight">focos de incendio 🔥</span> para apagarlos con agua 💧. Si un árbol se quema, podés replantarlo con <strong>Compost ♻️ o Humus 🪱</strong>.</p><p>También juntá la basura del césped para tu bolsa 🎒.</p></div>
`;
const naturePanelRight = `
  <div class="info-card"><h3>🐟 El Dique</h3><p>Tocá un pez para pescarlo (<span class="highlight">+1 🐟</span>) y venderlo en el <strong>Almacén</strong>.</p><p><strong>¡Cuidá el balance!</strong> Dejá siempre al menos <span class="highlight">3 peces</span> para mantener el oxígeno 🫧 y esperá a que pase la crecida si llueve fuerte.</p></div>
  <div class="info-card"><h3>🐝 Polinizadores</h3><p>Las abejas 🐝, mariposas 🦋 y escarabajos 🪲 polinizan las flores.</p><p>Tocalos para guiarlos hacia una flor y obtener <span class="highlight">frutas 🍎 y semillas 🌱</span>.</p></div>
`;
const farmPanelLeft = `
  <div class="info-card"><h3>🐑 El Corral</h3><p>Los animales grandes comen <span class="highlight">cereales y forraje</span>. Los conejos comen <span class="highlight">verduras</span> y dan <span class="highlight">Abono de conejo 🐰</span> (vale el doble para Humus/Compost o se vende aparte).</p><p>Juntá el estiércol 💩 y esquilá ovejas/llamas para <span class="highlight">lana 🧶</span>.</p></div>
  <div class="info-card"><h3>♻️ Reciclaje</h3><p>Clasificá los residuos que juntaste en tu <span class="highlight">bolsa 🎒</span> en el río y el bosque.</p><p>Separar la basura <span class="highlight">limpia el río</span> y te da materiales para el <strong>taller creativo</strong>.</p></div>
`;
const farmPanelRight = `
  <div class="info-card"><h3>🌱 La Huerta Dividida</h3><p>Arriba: 🍎 Frutas y 🥕 Verduras (para conservas y conejos).<br>Abajo: 🌾 Cereales y Forraje (para animales y harina).</p><div class="seed-box seed-inventory-box"><h4>🌱 Tus semillas guardadas:</h4><div id="seed-inventory"></div></div></div>
  <div class="info-card"><h3>🪱 Lombrices</h3><p>Alimentá a las lombrices con compost (+30%) o con <span class="highlight">Abono de conejo 🐰</span> (+60% para Humus o +4 Compost ♻️).</p></div>
`;
const workshopPanelLeft = `
  <div class="info-card"><h3>🧶 El Telar</h3><p>La <span class="highlight">lana 🧶</span> de ovejas y llamas se <strong>hila</strong> y se <strong>teje</strong>.</p><p><strong>Click en la rueca de madera</strong> (5 veces = 1 hilo) y después <strong>2 hilos → 1 tejido</strong>.</p><p>¡Cada paso agrega valor!</p></div>
  <div class="info-card"><h3>🎨 Reciclaje Creativo</h3><p>El <span class="highlight">plástico, papel y vidrio</span> no son basura: con imaginación se transforman en algo nuevo.</p><p><strong>3 materiales 📦 → 1 manualidad 🎨</strong>.</p></div>
`;
const workshopPanelRight = `
  <div class="info-card"><h3>🍯 Procesados</h3><p>Las <span class="highlight">frutas</span> se hacen mermelada. Las <span class="highlight">verduras</span>, conserva. Los <span class="highlight">cereales</span> se muelen para hacer <strong>harina 🥖</strong>.</p><p><strong>Recetas:</strong> 3 frutas → 🍯 · 3 verduras → 🥫 · 2 cereales → 🥖</p></div>
  <div class="info-card"><h3>🧺 El Almacén</h3><p>Los clientes aparecen solos. ¡Vendé todo lo que produzcas!</p><div class="seed-box"><h4>🔁 El ciclo completo:</h4><p style="font-size: 13px; line-height: 1.5; margin: 0;">Naturaleza → Granja → Mercado → Almacén → Monedas → Semillas</p></div></div>
`;

function switchView(view) {
  if (window.KimunClassroom && !window.KimunClassroom.isViewAllowed(view)) {
    return;
  }
  state.currentView = view;
  state.natureMode = view === "nature";
  state.workshopMode = view === "workshop";
  state.selectingSeedFor = null;
  state.hints = [];
  state.particles = [];
  hideKimunBubble();
  document.getElementById("shop-modal").style.display = "none";
  document
    .querySelectorAll(".view-tab")
    .forEach((t) => t.classList.toggle("active", t.dataset.view === view));
  const leftCards = document.getElementById("cards-left");
  const rightCards = document.getElementById("cards-right");

  if (view === "nature") {
    if (leftCards) leftCards.innerHTML = naturePanelLeft;
    if (rightCards) rightCards.innerHTML = naturePanelRight;
    state.mercado.customers = [];
    stats();
    if (state.nature.isRaining) {
      decir(
        "🌧️ ¡Sigue lloviendo en Naturaleza! Esperá a que baje la crecida antes de acercarte al agua.",
        "#4fc3f7",
        5000,
        { speak: true },
      );
    } else {
      decir("🏞️ ¡Cuidemos la naturaleza! Limpiá el río y el bosque, pescá con equilibrio y completá el ciclo del agua.");
    }
  } else if (view === "workshop") {
    if (leftCards) leftCards.innerHTML = workshopPanelLeft;
    if (rightCards) rightCards.innerHTML = workshopPanelRight;
    state.mercado.customers = [];
    state.mercado.spawnTimer = 1.0;
    decir("🏪 ¡Bienvenido al Mercado! Transformá tu cosecha y vendé en el Almacén.", "#7ef0d0");
  } else {
    if (leftCards) leftCards.innerHTML = farmPanelLeft;
    if (rightCards) rightCards.innerHTML = farmPanelRight;
    if (!state.trash && state.trashBag.length > 0) nuevoResiduo();
    state.mercado.customers = [];
    stats();
    if (state.farmRainNotice === "clean_watered") {
      decir(
        "🌧️ ¡La lluvia limpia de la naturaleza regó y fortaleció tu huerta!",
        "#4fc3f7",
        5000,
        { speak: true },
      );
      state.farmRainNotice = null;
    } else if (state.farmRainNotice === "clean_moist") {
      decir(
        "🌧️ ¡La lluvia limpia humedeció la tierra de tu huerta! Tus próximas siembras crecerán más rápido.",
        "#4fc3f7",
        5000,
        { speak: true },
      );
      state.farmRainNotice = null;
    } else if (state.farmRainNotice === "dirty") {
      decir(
        "⛈️ Hubo lluvia sucia en la naturaleza… limpiá el río y el bosque para que la próxima riegue tu huerta.",
        "#ffb040",
        5000,
        { speak: true },
      );
      state.farmRainNotice = null;
    } else {
      decir("🌱 ¡A cuidar la granja agroecológica!");
    }
  }
  if (state.tutorial.active) {
    if (view === "farm" && state.tutorial.step === 4 && !state.trash) {
      if (state.trashBag.length === 0) {
        collectToTrashBag(BASURA_INORGANICA[Math.floor(Math.random() * BASURA_INORGANICA.length)]);
      }
      nuevoResiduo();
    }
    renderTutorialBar();
  }
  requestAnimationFrame(resizeCanvas);
  if (window.KimunA11y2) window.KimunA11y2.onViewChanged(view);
}

const ANIMAL_SHOP_CONFIG = {
  conejo: {
    base: 100,
    step: 50,
    max: 5,
    desc: "Produce Abono de conejo 🐰 (x2 en Humus/Compost o vendelo aparte)",
  },
  gallina: {
    base: 120,
    step: 60,
    max: 5,
    desc: "+1 Huevo 🥚 extra cada vez que juntás",
  },
  oveja: {
    base: 180,
    step: 80,
    max: 5,
    desc: "+1 Lana 🧶 extra cada vez que esquilás",
  },
  llama: {
    base: 220,
    step: 100,
    max: 5,
    desc: "+1 Lana 🧶 extra cada vez que esquilás",
  },
};
let currentShopTab = "seeds";

function getAnimalPrice(a) {
  const cfg = ANIMAL_SHOP_CONFIG[a.type];
  const owned = a.count || 1;
  return cfg.base + (owned - 1) * cfg.step;
}

function switchShopTab(tab) {
  currentShopTab = tab;
  document.querySelectorAll("#shop-tabs .tab-btn").forEach((btn, i) => {
    btn.classList.toggle(
      "active",
      (tab === "seeds" && i === 0) || (tab === "animals" && i === 1),
    );
  });
  renderShop();
}

function openShop() {
  renderShop();
  document.getElementById("shop-modal").style.display = "flex";
}
function openSeedsModal() {
  stats();
  const modal = document.getElementById("seeds-modal");
  if (modal) modal.style.display = "flex";
}
function renderShop() {
  document.getElementById("shop-coins").textContent = state.monedas;
  const grid = document.getElementById("shop-grid");
  if (currentShopTab === "animals") {
    grid.innerHTML = state.animals
      .map((a) => {
        const cfg = ANIMAL_SHOP_CONFIG[a.type];
        const owned = a.count || 1;
        const isMax = owned >= cfg.max;
        const price = getAnimalPrice(a);
        const canBuy = !isMax && state.monedas >= price;
        const btnLabel = isMax ? `Máx (${cfg.max})` : `${price} 🪙`;
        return `<div class="shop-item"><div class="shop-emoji">${a.emoji}</div><div class="shop-info"><div class="shop-name">${a.nombre} (x${owned}/${cfg.max})</div><div class="shop-meta">${cfg.desc}</div></div><button class="shop-buy" ${canBuy ? "" : "disabled"} onclick="buyAnimal('${a.type}')">${btnLabel}</button></div>`;
      })
      .join("");
    return;
  }
  grid.innerHTML = CROPS.map((crop) => {
    const price = SEED_PRICES[crop.name],
      count = state.seeds[crop.name] || 0,
      canBuy = state.monedas >= price;
    const timeSec = Math.round(crop.time * 18);
    let typeLabel = "🍎";
    if (crop.type === "veggie") typeLabel = "🥕";
    if (crop.type === "cereal") typeLabel = "🌾";
    if (crop.type === "forraje") typeLabel = "🌿";
    return `<div class="shop-item"><div class="shop-emoji">${crop.emoji}</div><div class="shop-info"><div class="shop-name">${crop.name} ${typeLabel}</div><div class="shop-meta">⏱️ ${timeSec}s · 🌾 +${crop.yield} · Tenés: ${count}</div></div><button class="shop-buy" ${canBuy ? "" : "disabled"} onclick="buySeed('${crop.name}', ${price})">${price} 🪙</button></div>`;
  }).join("");
}
function buyAnimal(type) {
  const a = state.animals.find((x) => x.type === type);
  if (!a) return;
  const cfg = ANIMAL_SHOP_CONFIG[type];
  const owned = a.count || 1;
  if (owned >= cfg.max) {
    decir(
      `Ya alcanzaste el máximo de ${cfg.max} ${a.nombre}s en el corral.`,
      "#ffd9a0",
      4500,
      { speak: true },
    );
    playSound("error");
    return;
  }
  const price = getAnimalPrice(a);
  if (state.monedas < price) {
    decir("No tenés suficientes monedas 🪙", "#ffd9a0", 4500, { speak: true });
    playSound("error");
    return;
  }
  state.monedas -= price;
  a.count = owned + 1;
  state.puntos += 25;
  const art = a.type === "conejo" ? "un nuevo" : "una nueva";
  decir(`${a.emoji} ¡Sumaste ${art} ${a.nombre} al corral! Ahora tenés x${a.count}.`, "#7ef0d0");
  showToast(`${a.emoji} ¡${a.nombre} x${a.count} en tu corral!`);
  playSound("success");
  stats();
  renderShop();
  if (window.KimunClassroom) window.KimunClassroom.recordCoopAction();
}
function buySeed(name, price) {
  if (state.monedas < price) {
    decir("No tenés suficientes monedas 🪙", "#ffd9a0", 4500, { speak: true });
    playSound("error");
    return;
  }
  state.monedas -= price;
  state.seeds[name] = (state.seeds[name] || 0) + 1;
  state.puntos += 2;
  state.progress.seedsBought++;
  if (state.progress.seedsBought >= 10) unlockAchievement("reinvestment");
  checkSeedSovereignty();
  decir(`🌱 ¡Compraste 1 semilla de ${name}!`, "#7ef0d0");
  playSound("success");
  stats();
  renderShop();
  if (window.KimunClassroom) window.KimunClassroom.recordCoopAction();
}

const stationButtons = [];
let clickableAreas = [];
function stationButton(x, y, w, h, label, enabled, onClick, disabledHint, onDisabledClick) {
  if (isHighContrastMode()) {
    ctx.fillStyle = enabled ? "#000000" : "#e2e8f0";
    rrect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = enabled ? "#ffe600" : "#000000";
    ctx.lineWidth = 3;
    rrect(x, y, w, h, 10);
    ctx.stroke();
    texto(
      label,
      x + w / 2,
      y + h / 2 + 5,
      13.5,
      enabled ? "#ffe600" : "#000000",
      "center",
      "900",
    );
  } else if (!pixelSkin) {
    ctx.fillStyle = enabled ? "rgba(46, 125, 50, 0.28)" : "rgba(0, 0, 0, 0.1)";
    rrect(x, y + 2, w, h, 12);
    ctx.fill();
    ctx.fillStyle = enabled ? "#43a047" : "#cfd8dc";
    rrect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = enabled ? "#2e7d32" : "#b0bec5";
    ctx.lineWidth = 1.5;
    rrect(x, y, w, h, 12);
    ctx.stroke();
    texto(
      label,
      x + w / 2,
      y + h / 2 + 5,
      13.5,
      enabled ? "#ffffff" : "#546e7a",
      "center",
      "900",
    );
  } else {
    // Botón pixel-art con bisel y sombra escalonada
    const px = Math.round(x), py = Math.round(y), pw = Math.round(w), ph = Math.round(h);
    ctx.fillStyle = enabled ? "#0d3311" : "#475569";
    ctx.fillRect(px + 3, py + 3, pw, ph);
    ctx.fillStyle = enabled ? "#2e7d32" : "#cbd5e1";
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = enabled ? "#6ee7b7" : "#f1f5f9";
    ctx.fillRect(px + 2, py + 2, pw - 4, 3);
    ctx.fillStyle = enabled ? "#1b5e20" : "#94a3b8";
    ctx.fillRect(px + 2, py + ph - 5, pw - 4, 3);
    ctx.strokeStyle = enabled ? "#0d3311" : "#475569";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    texto(
      label,
      x + w / 2,
      y + h / 2 + 5,
      13.5,
      enabled ? "#ffffff" : "#475569",
      "center",
      "900",
    );
  }
  if (enabled) {
    stationButtons.push({ x, y, w, h, onClick });
  } else if (disabledHint) {
    stationButtons.push({
      x, y, w, h,
      onClick: () => {
        showHint(x + w / 2, y + h / 2, disabledHint);
        if (onDisabledClick) onDisabledClick();
      },
    });
  }
}
function addClickable(r, handler) {
  clickableAreas.push({ ...r, handler });
}

function renderTelar() {
  const P = W1, s = state.telar;
  drawPanel(P, "Telar Artesanal", "🧶", "rgba(255, 250, 240, 0.88)");
  const centerX = P.x + P.w / 2;
  const hasWool = state.lana > 0;

  ctx.fillStyle = hasWool ? "#e8f5e9" : "rgba(255, 255, 255, 0.94)";
  rrect(P.x + 22, P.y + 34, P.w - 44, 26, 9);
  ctx.fill();
  texto(
    hasWool
      ? "🧶 ¡Tocá la rueca 5 veces para hilar tu lana!"
      : "🧶 Traé lana (esquilando 🐑 o 🦙 en la Granja)",
    centerX,
    P.y + 51,
    12,
    hasWool ? "#2e7d32" : "#5c6470",
    "center",
    "800",
  );

  const wheelY = P.y + 118;
  const wheelR = 45;

  // Halo suave cuando hay lana disponible para hilar
  if (hasWool) {
    const pulse = 0.55 + 0.45 * Math.sin(state.time * 4);
    ctx.fillStyle = `rgba(232, 185, 35, ${0.14 + pulse * 0.14})`;
    ctx.beginPath();
    ctx.arc(centerX, wheelY, wheelR + 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Base de rueca artesanal con borde madera
  ctx.fillStyle = pixelSkin ? "#fdf5dc" : "#fffcf2";
  ctx.beginPath();
  ctx.arc(centerX, wheelY, wheelR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hasWool ? "#c48b3b" : "#c8cfd8";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Rueca / timón artesanal de madera que gira al hacer clic
  ctx.save();
  ctx.translate(centerX, wheelY);
  ctx.rotate(s.wheelAngle);
  if (pixelSkin) {
    emoji("☸️", 0, 0, 56);
  } else {
    // Rueda de madera clásica dibujada a mano (nunca un cuadrado violeta en Windows)
    const spokeColor = "#8d5524";
    const woodLight = "#c68642";
    const woodDark = "#5c3314";
    // 8 rayos con manijitas de madera
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      const cos = Math.cos(ang), sin = Math.sin(ang);
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cos * 33, sin * 33);
      ctx.stroke();
      ctx.strokeStyle = woodLight;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cos * 32, sin * 32);
      ctx.stroke();
      // Pomito exterior de la manija
      ctx.fillStyle = spokeColor;
      ctx.beginPath();
      ctx.arc(cos * 33, sin * 33, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // Aro principal de madera
    ctx.strokeStyle = woodDark;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = woodLight;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
    // Eje central dorado
    ctx.fillStyle = "#f5c23b";
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = woodDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#8d5524";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Arco de progreso alrededor de la rueca
  if (s.spin > 0) {
    ctx.beginPath();
    ctx.arc(centerX, wheelY, wheelR + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (s.spin / 100));
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  addClickable({ x: centerX - 54, y: wheelY - 50, w: 108, h: 100 }, () => {
    if (state.lana <= 0) {
      showHint(centerX, wheelY, "Te falta lana 🧶 — esquilá 🐑 o 🦙 en la Granja");
      registerKimunError("telarNoLana");
      return;
    }
    resetKimunError("telarNoLana");
    s.spin += 20;
    s.wheelAngle += 1;
    playSound("pop");
    spawnParticles(centerX, wheelY, 4, ["🧶", "✨"]);
    if (s.spin >= 100) {
      s.spin = 0;
      s.hilo++;
      state.lana--;
      state.puntos += 8;
      unlockAchievement("first_hilo");
      decir("🧵 ¡Hilo listo! (+8 ⭐). Juntá 2 hilos para tejer un abrigo.");
      playSound("success");
      stats();
    }
  });

  // Barra de hilado
  barra(P.x + 36, P.y + 176, P.w - 72, 11, s.spin / 100, "#f59e0b");
  texto(
    s.spin > 0 ? `Hilando: ${Math.round(s.spin / 20)}/5` : "5 toques = 1 hilo 🧵",
    centerX,
    P.y + 201,
    11.5,
    "#6d4c41",
    "center",
    "800",
  );

  // Tres tarjetitas limpias con los contadores del Telar
  const telarStats = [
    { icon: "🧶", label: "Lana", val: state.lana, bg: "#fff3e0", color: "#e65100" },
    { icon: "🧵", label: "Hilo", val: s.hilo, bg: "#e3f2fd", color: "#0277bd" },
    { icon: "🧣", label: "Tejido", val: s.tejido, bg: "#e8f5e9", color: "#2e7d32" },
  ];
  const cardW = 132, cardGap = 12;
  const startSX = P.x + (P.w - (cardW * 3 + cardGap * 2)) / 2;
  telarStats.forEach((st, idx) => {
    const sx = startSX + idx * (cardW + cardGap);
    ctx.fillStyle = st.bg;
    rrect(sx, P.y + 210, cardW, 30, 9);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    texto(`${st.icon} ${st.label}: ${st.val}`, sx + cardW / 2, P.y + 229, 12.5, st.color, "center", "900");
  });

  const tejidoPrice = PRODUCT_INFO.tejido.basePrice * (state.mercado.upgraded ? 2 : 1);
  stationButton(
    centerX - 125, P.y + P.h - 54, 250, 40,
    `🧶 Tejer (2🧵 → 1🧣 · ${tejidoPrice}🪙)`,
    s.hilo >= 2,
    () => {
      s.hilo -= 2;
      s.tejido++;
      state.puntos += 15;
      state.progress.wovenCount++;
      resetKimunError("telarNoHilo");
      unlockAchievement("first_tejido");
      if (state.progress.wovenCount >= 5) unlockAchievement("weaver");
      playSound("success");
      spawnParticles(centerX, P.y + P.h - 34, 8, ["🧣", "✨", "🌟"]);
      decir("🧣 ¡Tejido artesanal listo para vender en el Almacén! (+15 ⭐)");
      showEduFact("value_added");
      stats();
    },
    "Necesitás 2 hilos 🧵 (hilá lana en la rueca)",
    () => registerKimunError("telarNoHilo"),
  );
}

function renderConservas() {
  const P = W2, s = state.conservas;
  drawPanel(P, "Procesados", "🍯", "rgba(255, 252, 244, 0.88)", 200);
  drawPanelHintPill(P.x + 228, P.y - 12, 226, "Tocá ingredientes para elaborar");
  const centerX = P.x + P.w / 2;
  if (!s.harinaSlots) s.harinaSlots = [false, false];

  const rows = [
    {
      y: P.y + 34,
      bg: "#fff8e1",
      border: "#ffd54f",
      title: "🍯 Mermelada",
      recipe: "3 frutas → 1🍯",
      stockLabel: `Tenés: ${state.frutas} 🍎`,
      hasStock: state.frutas > 0,
      slots: FRUIT_SLOTS,
      filled: s.mermeladaSlots,
      onSlotClick: (i, sx, sy) => {
        if (state.frutas <= 0) {
          showHint(sx, sy, "Te faltan frutas 🍎 (cosechá o polinizá)");
          registerKimunError("procesarNoInput");
          return;
        }
        resetKimunError("procesarNoInput");
        state.frutas--;
        s.mermeladaSlots[i] = true;
        playSound("chop");
        spawnParticles(sx, sy, 5, ["✨", FRUIT_SLOTS[i]]);
        if (s.mermeladaSlots.every((x) => x)) {
          s.mermeladaSlots = [false, false, false];
          s.mermelada++;
          state.puntos += 12;
          state.progress.processedCount++;
          unlockAchievement("first_mermelada");
          if (state.progress.processedCount >= 5) unlockAchievement("artisan");
          playSound("success");
          decir("🍯 ¡Mermelada casera lista para el Almacén! (+12 ⭐)");
          showEduFact("value_added");
        }
        stats();
      },
    },
    {
      y: P.y + 106,
      bg: "#e8f5e9",
      border: "#81c784",
      title: "🥫 Conserva",
      recipe: "3 verduras → 1🥫",
      stockLabel: `Tenés: ${state.verduras} 🥕`,
      hasStock: state.verduras > 0,
      slots: VEGGIE_SLOTS,
      filled: s.conservaSlots,
      onSlotClick: (i, sx, sy) => {
        if (state.verduras <= 0) {
          showHint(sx, sy, "Te faltan verduras 🥕 (plantá arriba en la Huerta)");
          registerKimunError("procesarNoInput");
          return;
        }
        resetKimunError("procesarNoInput");
        state.verduras--;
        s.conservaSlots[i] = true;
        playSound("chop");
        spawnParticles(sx, sy, 5, ["✨", VEGGIE_SLOTS[i]]);
        if (s.conservaSlots.every((x) => x)) {
          s.conservaSlots = [false, false, false];
          s.conserva++;
          state.puntos += 12;
          state.progress.processedCount++;
          unlockAchievement("first_conserva");
          if (state.progress.processedCount >= 5) unlockAchievement("artisan");
          playSound("success");
          decir("🥫 ¡Conserva artesanal lista para el Almacén! (+12 ⭐)");
        }
        stats();
      },
    },
    {
      y: P.y + 178,
      bg: "#fff3e0",
      border: "#ffb74d",
      title: "🥖 Molienda",
      recipe: "2 cereales → 1🥖",
      stockLabel: `Tenés: ${state.cereales} 🌾`,
      hasStock: state.cereales > 0,
      slots: ["🌾", "🌽"],
      filled: s.harinaSlots,
      onSlotClick: (i, sx, sy) => {
        if (state.cereales <= 0) {
          showHint(sx, sy, "Te faltan cereales 🌾 (plantá abajo en la Huerta)");
          registerKimunError("procesarNoInput");
          return;
        }
        resetKimunError("procesarNoInput");
        state.cereales--;
        s.harinaSlots[i] = true;
        playSound("chop");
        spawnParticles(sx, sy, 5, ["✨", i === 0 ? "🌾" : "🌽"]);
        if (s.harinaSlots.every((x) => x)) {
          s.harinaSlots = [false, false];
          state.harina++;
          state.puntos += 12;
          state.progress.processedCount++;
          unlockAchievement("first_harina");
          if (state.progress.processedCount >= 5) unlockAchievement("artisan");
          playSound("success");
          decir("🥖 ¡Harina molida lista para el Almacén! (+12 ⭐)");
        }
        stats();
      },
    },
  ];

  rows.forEach((row) => {
    const rx = P.x + 16, rw = P.w - 32, rh = 64;
    ctx.fillStyle = row.bg;
    rrect(rx, row.y, rw, rh, 12);
    ctx.fill();
    ctx.strokeStyle = row.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    texto(row.title, rx + 14, row.y + 24, 14, "#2b2b3d", "left", "900");
    texto(row.recipe, rx + 14, row.y + 41, 11.5, "#5c6470", "left", "700");
    texto(
      row.stockLabel,
      rx + 14,
      row.y + 56,
      11.5,
      row.hasStock ? "#2e7d32" : "#90a4ae",
      "left",
      "900",
    );

    const slotSize = 46;
    const slotGap = 14;
    const totalSlotsW = row.slots.length * slotSize + (row.slots.length - 1) * slotGap;
    const rightAreaCenter = rx + 305;
    const firstSlotX = rightAreaCenter - totalSlotsW / 2 + slotSize / 2;
    const slotY = row.y + rh / 2;

    row.slots.forEach((em, i) => {
      const sx = firstSlotX + i * (slotSize + slotGap);
      if (row.filled[i]) {
        ctx.fillStyle = "#c8e6c9";
        rrect(sx - 23, slotY - 23, 46, 46, 10);
        ctx.fill();
        ctx.strokeStyle = "#4caf50";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.save();
        ctx.globalAlpha = 0.45;
        emoji(em, sx, slotY, 26);
        ctx.restore();
        emoji("✅", sx + 12, slotY + 12, 16);
      } else {
        ctx.fillStyle = "#ffffff";
        rrect(sx - 23, slotY - 23, 46, 46, 10);
        ctx.fill();
        ctx.strokeStyle = row.hasStock ? "#4caf50" : "rgba(0,0,0,0.14)";
        ctx.lineWidth = row.hasStock ? 2.4 : 1.8;
        ctx.stroke();
        emoji(em, sx, slotY, 28);

        addClickable({ x: sx - 23, y: slotY - 23, w: 46, h: 46 }, () => {
          row.onSlotClick(i, sx, slotY);
        });
      }
    });
  });

  // Resumen de producidos al pie
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  rrect(P.x + 16, P.y + P.h - 46, P.w - 32, 32, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  texto(
    `🍯 Mermeladas: ${s.mermelada}   ·   🥫 Conservas: ${s.conserva}   ·   🥖 Harina: ${state.harina}`,
    centerX,
    P.y + P.h - 25,
    12.5,
    "#2b2b3d",
    "center",
    "900",
  );
}

function renderCreativo() {
  const P = W3, s = state.creativo;
  drawPanel(P, "Reciclaje Creativo", "🎨", "rgba(250, 245, 255, 0.88)");
  const centerX = P.x + P.w / 2;
  const offsets = SLOT_OFFSETS;
  const hasMat = state.materialReciclado > 0;

  ctx.fillStyle = hasMat ? "#f3e5f5" : "rgba(255, 255, 255, 0.94)";
  rrect(P.x + 22, P.y + 34, P.w - 44, 42, 10);
  ctx.fill();
  texto("🎨 3 materiales reciclados → 1 manualidad única", centerX, P.y + 52, 13, "#4a148c", "center", "900");
  texto(
    hasMat
      ? "Tocá cada material para crear arte sustentable"
      : "Clasificá plástico, papel o vidrio en la Granja para conseguir 📦",
    centerX,
    P.y + 69,
    11.5,
    "#5c6470",
    "center",
    "700",
  );

  // Mesa de trabajo creativa
  ctx.fillStyle = "#fdf6ec";
  rrect(P.x + 22, P.y + 86, P.w - 44, 128, 14);
  ctx.fill();
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = "#ce93d8";
  ctx.lineWidth = 2;
  rrect(P.x + 22, P.y + 86, P.w - 44, 128, 14);
  ctx.stroke();
  ctx.restore();

  const MATS = MATERIAL_SLOTS, slotY = P.y + 150;
  MATS.forEach((me, i) => {
    const mx = centerX + offsets[i];
    if (i < s.used) {
      ctx.fillStyle = "#e8f5e9";
      rrect(mx - 40, slotY - 40, 80, 80, 14);
      ctx.fill();
      ctx.strokeStyle = "#66bb6a";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.45;
      emoji(me, mx, slotY, 44);
      ctx.restore();
      emoji("✅", mx + 22, slotY + 22, 22);
    } else {
      ctx.fillStyle = "#ffffff";
      rrect(mx - 40, slotY - 40, 80, 80, 14);
      ctx.fill();
      ctx.strokeStyle = hasMat ? "#ab47bc" : "rgba(0,0,0,0.14)";
      ctx.lineWidth = hasMat ? 2.5 : 2;
      ctx.stroke();

      const bob = prefersReducedMotion ? 0 : Math.sin(state.time * 3 + i) * 3;
      const rot = prefersReducedMotion ? 0 : Math.sin(state.time + i) * 0.08;

      ctx.save();
      ctx.translate(mx, slotY + bob);
      ctx.rotate(rot);
      emoji(me, 0, 0, 44);
      ctx.restore();

      addClickable({ x: mx - 40, y: slotY - 40, w: 80, h: 80 }, () => {
        if (state.materialReciclado <= 0) {
          showHint(mx, slotY, "Te falta material 📦 — reciclá en la Granja");
          registerKimunError("creativeNoMaterial");
          return;
        }
        resetKimunError("creativeNoMaterial");
        state.materialReciclado--;
        s.used++;
        playSound("chop");
        spawnParticles(mx, slotY, 6, ["⚡", "✨", "⭐"]);
        if (s.used >= 3) {
          s.used = 0;
          s.manualidad++;
          state.puntos += 12;
          state.progress.craftsCount++;
          unlockAchievement("first_manualidad");
          if (state.progress.craftsCount >= 5) unlockAchievement("creative_maker");
          playSound("success");
          spawnParticles(centerX, slotY, 10, ["🎨", "✨", "🌟"]);
          decir("🎨 ¡Manualidad sustentable creada! (+12 ⭐) Lista para vender.");
        }
        stats();
      });
    }
  });

  // Barra de avance de la manualidad (0/3 .. 2/3)
  barra(P.x + 42, P.y + 224, P.w - 84, 11, s.used / 3, "#ab47bc");
  texto(`Progreso de la obra: ${s.used}/3 materiales`, centerX, P.y + 248, 11.5, "#6a1b9a", "center", "800");

  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  rrect(P.x + 22, P.y + P.h - 46, P.w - 44, 32, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  texto(
    `🎨 Manualidades: ${s.manualidad}   ·   📦 Material disponible: ${state.materialReciclado}`,
    centerX, P.y + P.h - 25, 12.5, "#2b2b3d", "center", "900",
  );
}

function renderMercado() {
  const P = W4, m = state.mercado;
  drawPanel(P, "Almacén", "🧺", "rgba(255, 251, 242, 0.9)", 150);
  const priceMult = m.upgraded ? 2 : 1;

  // Monedas al lado del título
  ctx.fillStyle = "#fff3c4";
  rrect(P.x + 174, P.y - 15, 86, 34, 17);
  ctx.fill();
  ctx.strokeStyle = "#e8b923";
  ctx.lineWidth = 2;
  ctx.stroke();
  texto(`🪙 ${state.monedas}`, P.x + 217, P.y + 8, 15, "#5d4000", "center", "900");

  // Cartel de mejora x2 siempre visible (activo / desbloqueable / bloqueado)
  const upgX = P.x + 268, upgW = 186;
  if (m.upgraded) {
    ctx.fillStyle = "#fff8e1";
    rrect(upgX, P.y - 15, upgW, 34, 17);
    ctx.fill();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.stroke();
    texto("⭐ Precios x2 Activo", upgX + upgW / 2, P.y + 8, 13.5, "#b45309", "center", "900");
  } else if (state.monedas >= 50) {
    const glow = 0.85 + 0.15 * Math.sin(state.time * 6);
    ctx.fillStyle = `rgba(56, 142, 60, ${glow})`;
    rrect(upgX, P.y - 15, upgW, 34, 17);
    ctx.fill();
    ctx.strokeStyle = "#1b5e20";
    ctx.lineWidth = 2;
    ctx.stroke();
    texto("⭐ Mejorar x2 (50🪙)", upgX + upgW / 2, P.y + 8, 13.5, "#ffffff", "center", "900");
    addClickable({ x: upgX, y: P.y - 15, w: upgW, h: 34 }, () => {
      state.monedas -= 50;
      m.upgraded = true;
      state.puntos += 25;
      unlockAchievement("market_upgraded");
      decir("⭐ ¡Almacén mejorado! Ahora todos tus productos valen el doble (x2 🪙).", "#f0e68c");
      spawnParticles(upgX + upgW / 2, P.y + 5, 12, ["⭐", "🪙", "✨"]);
      playSound("success");
      stats();
    });
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    rrect(upgX, P.y - 15, upgW, 34, 17);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    texto("🔒 Mejorar x2 (50🪙)", upgX + upgW / 2, P.y + 8, 12.5, "#788292", "center", "800");
    addClickable({ x: upgX, y: P.y - 15, w: upgW, h: 34 }, () => {
      showHint(upgX + upgW / 2, P.y + 20, `Te faltan ${50 - state.monedas}🪙 para duplicar los precios del Almacén`);
    });
  }

  // Columna izquierda: Inventario con precios y stock
  const invX = P.x + 14, invW = 216;
  ctx.fillStyle = "#ffffff";
  rrect(invX, P.y + 32, invW, 24, 8);
  ctx.fill();
  texto("📦 Stock y Precios", invX + invW / 2, P.y + 49, 13, "#2b2b3d", "center", "900");

  let iy = P.y + 66;
  MARKET_ITEMS.forEach((item) => {
    const count = getInventory(item.key);
    const unitPrice = PRODUCT_INFO[item.key].basePrice * priceMult;

    ctx.fillStyle = count > 0 ? "#ffffff" : "rgba(255, 255, 255, 0.72)";
    rrect(invX, iy - 9.5, invW, 19, 5);
    ctx.fill();
    if (count > 0) {
      ctx.strokeStyle = "#c8e6c9";
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    emoji(item.emoji, invX + 14, iy, 14);
    texto(item.label, invX + 26, iy + 3.5, 11.2, count > 0 ? "#2b2b3d" : "#788292", "left", "800");
    texto(`${unitPrice}🪙`, invX + 168, iy + 3.5, 10.5, "#b45309", "right", "800");

    ctx.fillStyle = count > 0 ? "#e8f5e9" : "#f1f3f5";
    rrect(invX + 174, iy - 7.5, 36, 15, 5);
    ctx.fill();
    texto(`x${count}`, invX + 192, iy + 3.5, 10.5, count > 0 ? "#2e7d32" : "#9aa3af", "center", "900");

    iy += 20.8;
  });

  // Columna derecha: Puesto de feria con toldo a rayas y mostrador de madera
  const stallX = P.x + 240, stallY = P.y + 32, stallW = 216, stallH = 264;
  ctx.save();
  rrect(stallX, stallY, stallW, stallH, 14);
  ctx.clip();

  // Fondo cálido del puesto
  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(stallX, stallY, stallW, stallH);

  // Toldo rayado blocky estilo Roblox en la parte superior del puesto
  const stripeW = 24;
  for (let sx = stallX; sx < stallX + stallW; sx += stripeW) {
    const isCoral = Math.floor((sx - stallX) / stripeW) % 2 === 0;
    ctx.fillStyle = isCoral ? "#ef4444" : "#fffbeb";
    ctx.fillRect(sx, stallY, stripeW, 22);
    ctx.beginPath();
    ctx.arc(sx + stripeW / 2, stallY + 22, stripeW / 2, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, stallY);
    ctx.lineTo(sx, stallY + 22);
    ctx.arc(sx + stripeW / 2, stallY + 22, stripeW / 2, Math.PI, 0, true);
    ctx.stroke();
  }

  // Rango del feriante debajo del toldo
  const rank = getRank();
  robloxCard(stallX + 12, stallY + 38, stallW - 24, 28, 9, "#ffffff", "#1e293b", "rgba(15,23,42,0.18)", 2.5);
  texto(
    `${rank.icon} ${rank.name}  ·  ${m.totalSold} ventas`,
    stallX + stallW / 2,
    stallY + 57,
    12,
    "#1e293b",
    "center",
    "900",
  );

  // Mostrador de madera al pie del puesto + consigna clara
  ctx.fillStyle = "#78350f";
  ctx.fillRect(stallX, stallY + stallH - 24, stallW, 24);
  ctx.fillStyle = "#b45309";
  ctx.fillRect(stallX, stallY + stallH - 24, stallW, 7);
  ctx.strokeStyle = pixelSkin ? "#2b1d14" : "#5c3314";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(stallX, stallY + stallH - 24);
  ctx.lineTo(stallX + stallW, stallY + stallH - 24);
  ctx.stroke();
  texto(
    m.customers.length > 0
      ? "👆 Tocá un cliente para vender"
      : "🧺 Puesto de venta directa",
    stallX + stallW / 2,
    stallY + stallH - 6,
    11,
    "#fef3c7",
    "center",
    "900",
  );

  const allEmpty = MARKET_ITEMS.every((item) => getInventory(item.key) === 0);
  if (m.customers.length === 0) {
    robloxCard(stallX + 14, stallY + 124, stallW - 28, 52, 10, "#ffffff", "#1e293b", "rgba(15,23,42,0.18)", 3);
    if (allEmpty) {
      texto("Producí algo para vender", stallX + stallW / 2, stallY + 146, 12.5, "#1e293b", "center", "900");
      texto("en las estaciones o pescá 🐟", stallX + stallW / 2, stallY + 164, 11.5, "#475569", "center", "700");
    } else {
      texto("👋 ¡Ya vienen clientes!", stallX + stallW / 2, stallY + 155, 13, "#15803d", "center", "900");
    }
  }

  m.customers.forEach((c) => {
    const cy = c.y + (prefersReducedMotion ? 0 : Math.sin(c.bob) * 3);
    let shakeX = 0;
    if (c.shake > 0 && !prefersReducedMotion) {
      shakeX = Math.sin(state.time * 50) * 5 * c.shake;
    }
    ctx.save();
    ctx.translate(shakeX, 0);
    const canServe = getInventory(c.wants) > 0;
    if (c.state === "walking_out") {
      drawRobloxAvatar(c.x, cy + 12, c.avatar, true, c.emoji);
      emoji("✨", c.x + 18, cy - 18, 18);
      ctx.restore();
      return;
    }
    if (canServe && c.state === "waiting") {
      const pulse = 0.6 + 0.4 * Math.sin(state.time * 4);
      ctx.fillStyle = `rgba(34, 197, 94, ${pulse * 0.34})`;
      rrect(c.x - 32, cy - 12, 64, 52, 14);
      ctx.fill();
    }
    const wantInfo = PRODUCT_INFO[c.wants];
    const wantPrice = wantInfo.basePrice * priceMult;

    robloxCard(
      c.x - 56,
      cy - 50,
      112,
      34,
      10,
      canServe ? "#dcfce7" : "#ffffff",
      canServe ? "#15803d" : "#1e293b",
      "rgba(15,23,42,0.18)",
      2.5,
    );
    ctx.beginPath();
    ctx.moveTo(c.x - 7, cy - 16);
    ctx.lineTo(c.x + 7, cy - 16);
    ctx.lineTo(c.x, cy - 8);
    ctx.fillStyle = canServe ? "#dcfce7" : "#ffffff";
    ctx.fill();
    emoji(wantInfo.emoji, c.x - 35, cy - 33, 19);
    texto(`x1 · +${wantPrice}🪙`, c.x + 12, cy - 29, 11.5, "#1e293b", "center", "900");

    // Cliente (emoji clásico o avatar blocky Roblox)
    drawRobloxAvatar(c.x, cy + 12, c.avatar, false, c.emoji);
    if (c.state === "waiting") {
      addClickable({ x: c.x - 56, y: cy - 50, w: 112, h: 92 }, () => serveCustomer(c));
    }
    ctx.restore();
  });

  // Cartelito de última venta flotando arriba del puesto (sin tapar clientes)
  if (state.lastSale) {
    const ls = state.lastSale;
    const alpha = Math.min(1, ls.timer / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    robloxCard(stallX + 8, stallY + 72, stallW - 16, 24, 8, "#fef08a", "#92400e", "rgba(146,64,14,0.25)", 2);
    texto(
      `${ls.emoji} ¡Vendido! +${ls.earned}🪙`,
      stallX + stallW / 2,
      stallY + 88,
      12,
      "#78350f",
      "center",
      "900",
    );
    ctx.restore();
  }

  ctx.restore(); // Fin del clip del puesto

  // Borde del puesto (madera pixelada en Pixel Art, suave en Clásico)
  ctx.strokeStyle = pixelSkin ? "#5c3314" : "#e2cfa8";
  ctx.lineWidth = pixelSkin ? 3 : 1.8;
  if (pixelSkin) {
    ctx.strokeRect(Math.round(stallX) + 1, Math.round(stallY) + 1, Math.round(stallW) - 2, Math.round(stallH) - 2);
  } else {
    rrect(stallX, stallY, stallW, stallH, 14);
    ctx.stroke();
  }
}

function renderWorkshop() {
  stationButtons.length = 0;
  clickableAreas.length = 0;
  paintChecker(WORKSHOP_PATTERN, WORKSHOP_CLASSIC);
  if (!isHighContrastMode()) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.fillRect(0, 0, W, H);
  }

  renderTelar();
  renderConservas();
  renderCreativo();
  renderMercado();
}

function handleWorkshopClick(x, y) {
  for (let btn of stationButtons) {
    if (inside(x, y, btn)) {
      btn.onClick();
      return;
    }
  }
  for (let i = clickableAreas.length - 1; i >= 0; i--) {
    if (inside(x, y, clickableAreas[i])) {
      clickableAreas[i].handler();
      return;
    }
  }
  playSound("pop");
}

function createPixelGrassPattern(c1, c2, bladeDark, bladeLight, flowerColor) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const t = tile.getContext("2d");
  // Damero suave en bloques de 32px con textura de píxeles 4x4 estilo Stardew Valley
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      t.fillStyle = (row + col) % 2 === 0 ? c1 : c2;
      t.fillRect(col * 32, row * 32, 32, 32);
    }
  }
  // Briznas de pasto pixeladas (4x4 px)
  t.fillStyle = bladeDark;
  [[8, 12], [12, 16], [40, 20], [44, 16], [20, 48], [52, 44]].forEach(([x, y]) => t.fillRect(x, y, 4, 4));
  t.fillStyle = bladeLight;
  [[12, 12], [44, 20], [24, 44], [56, 40], [4, 36]].forEach(([x, y]) => t.fillRect(x, y, 4, 4));
  if (flowerColor) {
    t.fillStyle = flowerColor;
    t.fillRect(24, 8, 4, 4);
    t.fillStyle = "#fde047";
    t.fillRect(48, 52, 4, 4);
  }
  return ctx.createPattern(tile, "repeat");
}
function createPixelTilePattern(c1, c2, grout) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const t = tile.getContext("2d");
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const bx = col * 32, by = row * 32;
      t.fillStyle = (row + col) % 2 === 0 ? c1 : c2;
      t.fillRect(bx, by, 32, 32);
      t.fillStyle = "rgba(255,255,255,0.22)";
      t.fillRect(bx, by, 32, 3);
      t.fillStyle = grout;
      t.fillRect(bx, by + 29, 32, 3);
      t.fillRect(bx + 29, by, 3, 32);
    }
  }
  return ctx.createPattern(tile, "repeat");
}
function createClassicPattern(colors) {
  const tile = document.createElement("canvas");
  tile.width = 64;
  tile.height = 64;
  const tileCtx = tile.getContext("2d");
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      tileCtx.fillStyle = colors[(row + col) % 2];
      tileCtx.fillRect(col * 32, row * 32, 32, 32);
    }
  }
  return ctx.createPattern(tile, "repeat");
}
const NATURE_PATTERN = createPixelGrassPattern("#6abf4b", "#62b544", "#4d9c35", "#86d964", "#ffffff");
const FARM_PATTERN = createPixelGrassPattern("#75cb53", "#6cc04b", "#55a33a", "#92e06e", "#fef08a");
const WORKSHOP_PATTERN = createPixelTilePattern("#cbe3ee", "#bed9e6", "rgba(74, 102, 122, 0.16)");
const NATURE_CLASSIC = createClassicPattern(["#7bc96f", "#73c267"]);
const FARM_CLASSIC = createClassicPattern(["#8ed870", "#84cf66"]);
const WORKSHOP_CLASSIC = createClassicPattern(["#d4e6f1", "#c6deec"]);
function paintChecker(pixelPattern, classicPattern) {
  if (isHighContrastMode()) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, H);
    return;
  }
  ctx.fillStyle = pixelSkin ? pixelPattern : (classicPattern || pixelPattern);
  ctx.fillRect(0, 0, W, H);
}
function grass() {
  paintChecker(FARM_PATTERN, FARM_CLASSIC);
  if (!isHighContrastMode()) {
    ctx.fillStyle = "rgba(255, 255, 240, 0.14)";
    ctx.fillRect(0, 0, W, H);
  }
}

function getTrashBagCount() {
  return state.trashBag.length + (state.trash && !state.trash.fromFarm ? 1 : 0);
}

function showFloodSafetyHint(x, y) {
  showHint(x, y, "🌧️ Con lluvia fuerte no te acerques a la orilla. Esperá a que baje el agua.");
  decir("⚠️ Crecida por lluvia fuerte: no te acerques a la orilla hasta que escampe.", "#ffb040");
}

function renderCicloAgua() {
  const S = N_SKY,
    n = state.nature;

  // Fondo de cielo en la franja superior de Naturaleza
  if (pixelSkin) {
    ctx.fillStyle = "rgba(59, 35, 20, 0.32)";
    ctx.fillRect(S.x + 3, S.y + 3, S.w, S.h);
  }

  const hc = isHighContrastMode();
  if (hc) {
    ctx.fillStyle = "#000000";
    rrect(S.x, S.y, S.w, S.h, 13);
    ctx.fill();
    ctx.strokeStyle = "#ffe600";
    ctx.lineWidth = 3;
    rrect(S.x, S.y, S.w, S.h, 13);
    ctx.stroke();
  } else {
    const skyGrad = ctx.createLinearGradient(S.x, S.y, S.x + S.w, S.y);
    if (n.isRaining) {
      if (n.rainType === "clean") {
        skyGrad.addColorStop(0, "#1d4ed8");
        skyGrad.addColorStop(0.5, "#2563eb");
        skyGrad.addColorStop(1, "#1e40af");
      } else {
        skyGrad.addColorStop(0, "#475569");
        skyGrad.addColorStop(0.5, "#334155");
        skyGrad.addColorStop(1, "#1e293b");
      }
    } else {
      skyGrad.addColorStop(0, "#bae6fd");
      skyGrad.addColorStop(0.5, "#7dd3fc");
      skyGrad.addColorStop(1, "#bae6fd");
    }
    ctx.fillStyle = skyGrad;
    if (pixelSkin) {
      ctx.fillRect(S.x, S.y, S.w, S.h);
      ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
      ctx.fillRect(S.x + 3, S.y + 3, S.w - 6, 4);
      ctx.strokeStyle = "#5c3314";
      ctx.lineWidth = 3;
      ctx.strokeRect(S.x + 1.5, S.y + 1.5, S.w - 3, S.h - 3);
    } else {
      rrect(S.x, S.y, S.w, S.h, 13);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2;
      rrect(S.x, S.y, S.w, S.h, 13);
      ctx.stroke();
    }
  }

  const textMain = hc ? "#ffe600" : n.isRaining ? "#ffffff" : "#0f172a";
  const pct = Math.round(n.cloudFill);

  // Izquierda: Sol o nube + título del ciclo
  if (n.isRaining) {
    drawBlockyCloud(S.x + 25, S.y + S.h / 2 + 2, 0.62, true, n.rainType !== "clean");
  } else if (!pixelSkin) {
    emoji("☀️", S.x + 24, S.y + S.h / 2, 20);
  } else {
    // Sol pixel-art 16-bit con rayitos de 3px
    const sx = Math.round(S.x + 24), sy = Math.round(S.y + S.h / 2);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(sx - 10, sy - 1, 20, 3);
    ctx.fillRect(sx - 1, sy - 10, 3, 20);
    ctx.fillRect(sx - 7, sy - 7, 14, 14);
    ctx.fillStyle = "#fde047";
    ctx.fillRect(sx - 5, sy - 5, 10, 10);
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(sx - 3, sy - 3, 4, 4);
  }
  texto("Ciclo del Agua", S.x + 42, S.y + 25, 14, textMain, "left", "900");

  // Centro: Nube blocky 3D que crece con el progreso + barra glossy
  const barX = S.x + 188;
  const barW = 418;
  const barY = S.y + 13;
  const barH = 14;
  const cloudScale = n.isRaining ? 0.72 : 0.56 + (n.cloudFill / 100) * 0.2;
  drawBlockyCloud(barX - 24, S.y + S.h / 2 + 2, cloudScale, n.isRaining, n.rainType !== "clean");

  if (n.isRaining) {
    const rainFrac = Math.max(0, n.rainTimer / n.rainDuration);
    const rainColor = n.rainType === "clean" ? "#4fc3f7" : "#cfd8dc";
    barra(barX, barY, barW, barH, rainFrac, rainColor);
    texto(
      `${Math.ceil(n.rainTimer)}s`,
      barX + barW + 12,
      S.y + 25,
      13,
      "#ffffff",
      "left",
      "900",
    );
  } else {
    const barColor =
      n.cloudRate >= 1.05
        ? "#0288d1"
        : n.cloudRate >= 0.55
          ? "#29b6f6"
          : "#90a4ae";
    barra(barX, barY, barW, barH, n.cloudFill / 100, barColor);
    texto(`${pct}%`, barX + barW + 12, S.y + 25, 13, textMain, "left", "900");
  }

  // Derecha: Píldora de estado en vivo
  const badgeX = S.x + 662;
  const badgeW = S.w - 674;
  let badgeBg = "rgba(255, 255, 255, 0.92)";
  let badgeColor = "#0277bd";
  let badgeText = "";

  if (n.isRaining) {
    badgeBg = n.rainType === "clean" ? "#fff8e1" : "#ffebee";
    badgeColor = n.rainType === "clean" ? "#e65100" : "#c62828";
    badgeText =
      n.rainType === "clean"
        ? "🌧️ ¡Lluvia limpia! · ⚠️ Alerta de crecida"
        : "⛈️ Lluvia sucia · ⚠️ Alerta de crecida";
  } else if (n.trees.some((t) => t.estado === "fuego")) {
    badgeBg = "#fff3e0";
    badgeColor = "#d84315";
    badgeText = "🔥 Hay fuego · Evaporación frenada";
  } else if (n.cloudRate >= 1.05) {
    badgeBg = "rgba(255, 255, 255, 0.94)";
    badgeColor = "#2e7d32";
    badgeText = "⬆️ Rápido · Ecosistema sano";
  } else if (n.cloudRate >= 0.55) {
    badgeBg = "rgba(255, 255, 255, 0.94)";
    badgeColor = "#0277bd";
    badgeText = "💧 Normal · Limpiá para acelerar";
  } else {
    badgeBg = "#fff3e0";
    badgeColor = "#e65100";
    badgeText = "⏸️ Lento · Limpiá basura o replantá";
  }

  ctx.fillStyle = badgeBg;
  rrect(badgeX, S.y + 7, badgeW, S.h - 14, 10);
  ctx.fill();
  texto(badgeText, badgeX + badgeW / 2, S.y + 24, 11.5, badgeColor, "center", "900");

  // Click informativo en la barra del cielo
  addClickable({ x: S.x, y: S.y, w: S.w, h: S.h }, () => {
    playSound("pop");
    if (n.isRaining) {
      decir(
        n.rainType === "clean"
          ? "🌧️ ¡Lluvia limpia! Recarga el dique, apaga incendios y riega tu huerta. Esperá a que baje la crecida."
          : "⛈️ Lluvia sucia por contaminación o fuego. Limpiá el río y el bosque para que la próxima riegue tu huerta.",
        "#4fc3f7",
        5000,
        { speak: true },
      );
    } else {
      decir(
        "☀️ Sol + agua limpia + bosque sano = vapor que llena la nube ☁️. Al 100% llueve y riega tu huerta.",
        "#9be08a",
        5000,
        { speak: true },
      );
    }
  });
}

function renderRio() {
  const P = N1,
    n = state.nature;
  drawPanel(P, "El Río", "🌊");

  const purity = Math.round(n.riverPurity);
  const pColor = purity >= 70 ? "#29b6f6" : purity >= 40 ? "#ffb300" : "#e53935";

  ctx.fillStyle = "rgba(255,255,255,0.95)";
  rrect(P.x + 14, P.y + 28, 276, 34, 10);
  ctx.fill();
  texto(`💧 Pureza del agua: ${purity}%`, P.x + 24, P.y + 42, 12.5, "#2b2b3d", "left", "900");
  barra(P.x + 24, P.y + 49, 256, 8, n.riverPurity / 100, pColor);

  ctx.fillStyle = "rgba(255,255,255,0.95)";
  rrect(P.x + 300, P.y + 28, 156, 34, 10);
  ctx.fill();
  texto(`🎒 Bolsa: ${getTrashBagCount()}`, P.x + 378, P.y + 50, 13.5, "#2e7d32", "center", "900");

  // Orillas y cauce del río con bordes blocky estilo Roblox
  const rx = P.x + 14,
    ry = P.y + 70,
    rw = P.w - 28,
    rh = 176;
  ctx.fillStyle = "#3f8f29";
  rrect(rx, ry, rw, rh, 12);
  ctx.fill();
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const waterColor = n.isRaining
    ? n.rainType === "clean"
      ? "#0284c7"
      : "#5d5a3e"
    : purity >= 70
      ? "#38bdf8"
      : purity >= 45
        ? "#14b8a6"
        : "#7e784f";
  ctx.fillStyle = waterColor;
  const waterMargin = n.isRaining ? 12 : 16;
  rrect(rx + 2, ry + waterMargin, rw - 4, rh - waterMargin * 2, 8);
  ctx.fill();
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Piedras blocky y vegetación decorativa en las orillas del río
  const bankDeco = [
    { e: "🪨", x: rx + 26, y: ry + 9, s: 14 },
    { e: "🌿", x: rx + 85, y: ry + 9, s: 15 },
    { e: "🪨", x: rx + 165, y: ry + 9, s: 13 },
    { e: "🪨", x: rx + 275, y: ry + 9, s: 15 },
    { e: "🌿", x: rx + 355, y: ry + 9, s: 15 },
    { e: "🪨", x: rx + 415, y: ry + 9, s: 14 },
    { e: "🌿", x: rx + 45, y: ry + rh - 8, s: 15 },
    { e: "🪨", x: rx + 125, y: ry + rh - 9, s: 15 },
    { e: "🪨", x: rx + 230, y: ry + rh - 8, s: 13 },
    { e: "🌿", x: rx + 315, y: ry + rh - 8, s: 15 },
    { e: "🪨", x: rx + 395, y: ry + rh - 9, s: 14 },
  ];
  bankDeco.forEach((d) => {
    if (d.e === "🪨") drawBlockyRock(d.x, d.y, d.s);
    else emoji(d.e, d.x, d.y, d.s);
  });

  // Piedras blocky 3D dentro del cauce con espuma de agua
  const riverRocks = [
    { x: rx + 78, y: ry + 54, s: 22 },
    { x: rx + 235, y: ry + 124, s: 25 },
    { x: rx + 372, y: ry + 66, s: 21 },
  ];
  riverRocks.forEach((rk) => {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 2.2;
    rrect(rk.x - rk.s * 0.72, rk.y - rk.s * 0.36 + 5, rk.s * 1.44, rk.s * 0.72, 6);
    ctx.stroke();
    drawBlockyRock(rk.x, rk.y, rk.s);
  });

  // Olas animadas de la corriente (más rápidas y marcadas durante la crecida)
  ctx.strokeStyle = n.isRaining ? "rgba(255, 255, 255, 0.6)" : "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = n.isRaining ? 2.6 : 2;
  const waveSpeed = n.isRaining ? 75 : 35;
  for (let row = 0; row < 3; row++) {
    const wy = ry + 45 + row * 42;
    const offset = ((state.time * waveSpeed + row * 50) % 90) - 45;
    for (let col = 0; col < 5; col++) {
      const wx = rx + 25 + col * 85 + offset;
      if (wx > rx + 10 && wx + 40 < rx + rw - 10) {
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 10, wy - (n.isRaining ? 7 : 5), wx + 20, wy);
        ctx.quadraticCurveTo(wx + 30, wy + (n.isRaining ? 7 : 5), wx + 40, wy);
        ctx.stroke();
      }
    }
  }

  // Pececitos de fondo si el río está limpio (cada uno mirando hacia donde nada)
  if (purity >= 65 && !n.isRaining) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    const fx1 = rx + 60 + ((state.time * 28) % (rw - 120));
    const fx2 = rx + rw - 60 - ((state.time * 22) % (rw - 120));
    ctx.save();
    ctx.translate(fx1, ry + 68);
    ctx.scale(-1, 1);
    emoji("🐟", 0, 0, 17);
    ctx.restore();
    emoji("🐟", fx2, ry + 118, 15);
    ctx.restore();
  }

  // Residuos flotando en el río (proporcionados al cauce)
  n.riverTrash.forEach((item, idx) => {
    const bob = prefersReducedMotion ? 0 : Math.sin(state.time * 3.5 + item.phase) * 3.5;
    const iy = item.y + bob;

    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.arc(item.x, iy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e53935";
    ctx.lineWidth = 2;
    ctx.stroke();

    emoji(item.icon, item.x, iy, 19);

    addClickable({ x: item.x - 24, y: iy - 24, w: 48, h: 48 }, () => {
      if (n.isRaining) {
        showFloodSafetyHint(item.x, iy);
        return;
      }
      const liveIdx = n.riverTrash.indexOf(item);
      if (liveIdx === -1) return;
      n.riverTrash.splice(liveIdx, 1);
      collectToTrashBag(item);
      if (window.KimunClassroom) window.KimunClassroom.onSoloNatureClean();
      n.riverPurity = Math.min(100, n.riverPurity + 10);
      state.puntos += 5;
      state.progress.riverCleaned++;
      if (n.riverPurity >= 100) unlockAchievement("river_clean");
      if (state.progress.riverCleaned >= 20) unlockAchievement("water_guardian");
      playSound("water");
      spawnParticles(item.x, iy, 6, ["💧", "🎒", "✨"]);
      decir(`🌊 ¡Sacaste ${item.icon} del río! Guardado en tu 🎒 bolsa para reciclar en la Granja.`);
      stats();
      advanceTutorial(2);
    });
  });

  if (n.isRaining) {
    // Cartel de crecida y bloqueo seguro de toda la orilla durante lluvia fuerte
    ctx.fillStyle = "rgba(255, 243, 224, 0.94)";
    rrect(P.x + P.w / 2 - 155, ry + rh / 2 - 16, 310, 32, 10);
    ctx.fill();
    ctx.strokeStyle = "#ef6c00";
    ctx.lineWidth = 2;
    ctx.stroke();
    texto("⚠️ CRECIDA · No acercarse a la orilla", P.x + P.w / 2, ry + rh / 2 + 5, 13, "#e65100", "center", "900");

    addClickable({ x: rx, y: ry, w: rw, h: rh }, () => {
      showFloodSafetyHint(P.x + P.w / 2, ry + rh / 2);
    });
  } else if (n.riverTrash.length === 0) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    rrect(P.x + P.w / 2 - 135, ry + rh / 2 - 16, 270, 32, 10);
    ctx.fill();
    texto("✨ ¡El río está limpio y cristalino!", P.x + P.w / 2, ry + rh / 2 + 5, 14, "#0277bd", "center", "900");
  }

  ctx.fillStyle = n.isRaining ? "#fff3e0" : "rgba(255,255,255,0.95)";
  rrect(P.x + 14, P.y + P.h - 34, P.w - 28, 24, 8);
  ctx.fill();
  texto(
    n.isRaining
      ? "🌧️ Alerta de crecida: esperá a que escampe para acercarte al agua"
      : "Tocá los residuos del agua para guardarlos en la 🎒 bolsa de clasificación",
    P.x + P.w / 2,
    P.y + P.h - 17,
    11.5,
    n.isRaining ? "#e65100" : "#2b2b3d",
    "center",
    "800",
  );
}

function renderDique() {
  const P = N2,
    n = state.nature;
  drawPanel(P, "El Dique", "🐟");

  const ox = Math.round(n.oxygen);
  const oxColor = ox >= 65 ? "#29b6f6" : ox >= 40 ? "#ffb300" : "#e53935";
  const count = n.fishes.length;
  const canFish = count > 3 && !n.isRaining;

  ctx.fillStyle = "rgba(255,255,255,0.95)";
  rrect(P.x + 14, P.y + 28, 246, 34, 10);
  ctx.fill();
  texto(`🫧 Oxígeno: ${ox}%`, P.x + 24, P.y + 42, 12.5, "#2b2b3d", "left", "900");
  barra(P.x + 24, P.y + 49, 226, 8, n.oxygen / 100, oxColor);

  ctx.fillStyle = canFish ? "rgba(255,255,255,0.95)" : "#fff3e0";
  rrect(P.x + 270, P.y + 28, 186, 34, 10);
  ctx.fill();
  texto(
    `🐟 Cardumen: ${count}/15`,
    P.x + 363,
    P.y + 50,
    13.5,
    canFish ? "#0277bd" : "#e65100",
    "center",
    "900",
  );

  // Espejo de agua del dique con costa blocky natural estilo Roblox
  const dx = P.x + 14,
    dy = P.y + 70,
    dw = P.w - 28,
    dh = 176;
  ctx.fillStyle = "#8d6e63";
  rrect(dx, dy, dw, dh, 14);
  ctx.fill();
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = n.isRaining
    ? n.rainType === "clean"
      ? "#0284c7"
      : "#475569"
    : ox >= 50
      ? "#38bdf8"
      : "#64748b";
  rrect(dx + 6, dy + 6, dw - 12, dh - 12, 10);
  ctx.fill();

  ctx.fillStyle = n.isRaining
    ? n.rainType === "clean"
      ? "#0369a1"
      : "#334155"
    : ox >= 50
      ? "#0284c7"
      : "#475569";
  rrect(dx + 14, dy + 14, dw - 28, dh - 28, 8);
  ctx.fill();

  // Piedras blocky y juncos decorativos en el contorno del dique
  const shoreDeco = [
    { e: "🪨", x: dx + 18, y: dy + 13, s: 15 },
    { e: "🌿", x: dx + 44, y: dy + 12, s: 15 },
    { e: "🪨", x: dx + dw - 20, y: dy + 13, s: 16 },
    { e: "🌿", x: dx + dw - 46, y: dy + 12, s: 15 },
    { e: "🌿", x: dx + 20, y: dy + dh - 10, s: 15 },
    { e: "🪨", x: dx + 46, y: dy + dh - 11, s: 15 },
    { e: "🪨", x: dx + dw - 22, y: dy + dh - 11, s: 15 },
    { e: "🌿", x: dx + dw - 48, y: dy + dh - 10, s: 15 },
  ];
  shoreDeco.forEach((d) => {
    if (d.e === "🪨") drawBlockyRock(d.x, d.y, d.s);
    else emoji(d.e, d.x, d.y, d.s);
  });

  // Burbujas de oxígeno
  if (ox >= 45) {
    for (let b = 0; b < 4; b++) {
      const bx = dx + 65 + b * 95;
      const by = dy + dh - 22 - (((state.time * 25 + b * 35) % (dh - 44)));
      emoji("🫧", bx, by, 15);
    }
  }

  // Peces de agua dulce de San Luis (Pejerrey, Trucha serrana y Carpa)
  n.fishes.forEach((f, idx) => {
    const bob = prefersReducedMotion ? 0 : Math.sin(state.time * 4 + f.phase) * 3.5;
    const fy = f.y + bob;
    const fSize = f.size || 29;
    const dirScale = f.vx > 0 ? -1 : 1;

    ctx.save();
    ctx.translate(f.x, fy);
    ctx.scale(dirScale * (f.sx || 1), f.sy || 1);
    emoji(f.sprite || f.emoji, 0, 0, fSize);
    ctx.restore();

    addClickable({ x: f.x - 25, y: fy - 22, w: 50, h: 44 }, () => {
      if (n.isRaining) {
        showFloodSafetyHint(f.x, fy);
        return;
      }
      if (n.fishes.length <= 3) {
        showHint(f.x, fy, "⚠️ ¡Dejá al menos 3 peces para cuidar el oxígeno!");
        decir(
          "⚠️ ¡Cuidemos el equilibrio del dique! Esperá a que se reproduzcan antes de pescar más.",
          "#ffb040",
        );
        registerKimunError("fishLowBalance");
        showEduFact("fish_balance");
        return;
      }
      resetKimunError("fishLowBalance");
      const liveIdx = n.fishes.indexOf(f);
      if (liveIdx === -1) return;
      const spName = f.nombre || "Pez";
      n.fishes.splice(liveIdx, 1);
      state.peces += 1;
      state.puntos += 10;
      n.oxygen = Math.max(25, n.oxygen - 10);
      unlockAchievement("first_fish");
      state.progress.fishSpeciesCaught.add(spName);
      if (state.progress.fishSpeciesCaught.size >= 3) {
        unlockAchievement("ichthyologist");
      }
      playSound("water");
      spawnParticles(f.x, fy, 7, ["🐟", "💧", "✨"]);
      decir(
        `🎣 ¡Pescaste 1 ${spName}! (+1 🐟 para el Almacén). Quedan ${n.fishes.length} en el dique.`,
      );
      stats();
    });
  });

  if (n.isRaining) {
    ctx.fillStyle = "rgba(255, 243, 224, 0.94)";
    rrect(P.x + P.w / 2 - 140, dy + dh / 2 - 16, 280, 32, 10);
    ctx.fill();
    ctx.strokeStyle = "#ef6c00";
    ctx.lineWidth = 2;
    ctx.stroke();
    texto("⚠️ CRECIDA · Pesca pausada por lluvia", P.x + P.w / 2, dy + dh / 2 + 5, 13, "#e65100", "center", "900");

    addClickable({ x: dx, y: dy, w: dw, h: dh }, () => {
      showFloodSafetyHint(P.x + P.w / 2, dy + dh / 2);
    });
  }

  ctx.fillStyle = n.isRaining ? "#fff3e0" : "rgba(255,255,255,0.95)";
  rrect(P.x + 14, P.y + P.h - 34, P.w - 28, 24, 8);
  ctx.fill();
  const footerMsg = n.isRaining
    ? "🌧️ Con lluvia fuerte no te acerques al dique · Esperá a que baje el agua"
    : count <= 3
      ? `⚠️ Población mínima (3): reproduciéndose (${Math.round(n.fishSpawnProgress * 100)}%)`
      : count < 15
        ? `Pejerrey, Trucha y Carpa (+1🐟) · Reproducción: ${Math.round(n.fishSpawnProgress * 100)}%`
        : "Tocá un pez (Pejerrey, Trucha o Carpa) para pescar cuidando el equilibrio";
  texto(
    footerMsg,
    P.x + P.w / 2,
    P.y + P.h - 17,
    11.5,
    n.isRaining || count <= 3 ? "#e65100" : "#2b2b3d",
    "center",
    "800",
  );
}

let CLASSIC_FOX_BITMAP = null;
function getCachedClassicFox() {
  if (CLASSIC_FOX_BITMAP) return CLASSIC_FOX_BITMAP;
  const off = document.createElement("canvas");
  off.width = 192;
  off.height = 160;
  const c = off.getContext("2d");
  c.save();
  c.scale(2, 2);
  c.translate(48, 44);
  c.lineJoin = "round";
  c.lineCap = "round";
  const INK = "#2b241f";

  // 1. Cola esponjosa en S hacia la derecha (gris-canela + punta oscura + mechón crema)
  c.fillStyle = "#9b8977";
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(14, 3);
  c.bezierCurveTo(26, -12, 41, -10, 42, 0);
  c.bezierCurveTo(43, 12, 27, 17, 13, 10);
  c.closePath();
  c.fill();
  c.stroke();

  // Sombra dorsal de la cola + punta crema esponjosa
  c.save();
  c.clip();
  c.fillStyle = "#5b534c";
  c.beginPath();
  c.ellipse(26, -3, 13, 4.8, -0.18, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#faf5ec";
  c.beginPath();
  c.moveTo(31, -8);
  c.quadraticCurveTo(35, 1, 31, 12);
  c.lineTo(45, 12);
  c.lineTo(45, -10);
  c.closePath();
  c.fill();
  c.restore();
  // Remarcamos contorno de la cola
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(14, 3);
  c.bezierCurveTo(26, -12, 41, -10, 42, 0);
  c.bezierCurveTo(43, 12, 27, 17, 13, 10);
  c.closePath();
  c.stroke();

  // 2. Patas lejanas (más oscuras para dar profundidad)
  const drawFoxLeg = (points, fill, pawFill) => {
    c.fillStyle = fill;
    c.strokeStyle = INK;
    c.lineWidth = 1.9;
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
    c.closePath();
    c.fill();
    c.stroke();
    const last = points[points.length - 1];
    const prev = points[points.length - 2];
    const px = (last[0] + prev[0]) / 2;
    const py = Math.max(last[1], prev[1]);
    c.fillStyle = pawFill;
    c.beginPath();
    c.ellipse(px - 1, py, 3.3, 2.2, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  };

  drawFoxLeg([[-6, 9], [-1, 9], [-3, 23], [-7, 23]], "#9a653d", "#332c28");
  drawFoxLeg([[9, 9], [14, 9], [17, 23], [13, 23]], "#8d5b37", "#332c28");

  // 3. Cuerpo estilizado de zorro gris serrano (torso + cuello fluido)
  c.fillStyle = "#a3978a";
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-16, -2);
  c.bezierCurveTo(-13, -11, -3, -10, 4, -7);
  c.bezierCurveTo(13, -6, 20, -2, 19, 6);
  c.bezierCurveTo(18, 13, 8, 14, -4, 13);
  c.bezierCurveTo(-13, 12, -18, 6, -16, -2);
  c.closePath();
  c.fill();

  // Sombreado dorsal gris plata-carbón + flanco canela + pecho crema
  c.save();
  c.clip();
  c.fillStyle = "#6c6864";
  c.beginPath();
  c.ellipse(4, -4, 17, 6.5, 0.08, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#c5895b";
  c.beginPath();
  c.ellipse(-6, 5, 11, 7, 0.15, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#faf5ec";
  c.beginPath();
  c.ellipse(-12, 6, 7.5, 8.5, 0.2, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(3, 13, 14, 4.5, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-16, -2);
  c.bezierCurveTo(-13, -11, -3, -10, 4, -7);
  c.bezierCurveTo(13, -6, 20, -2, 19, 6);
  c.bezierCurveTo(18, 13, 8, 14, -4, 13);
  c.bezierCurveTo(-13, 12, -18, 6, -16, -2);
  c.closePath();
  c.stroke();

  // 4. Patas cercanas (delantera y trasera musculosa con botitas oscuras)
  drawFoxLeg([[-12, 8], [-7, 9], [-10, 24], [-14, 24]], "#c7895a", "#2b241f");
  drawFoxLeg([[6, 6], [13, 6], [12, 15], [14, 24], [10, 24], [7, 15]], "#bd8154", "#2b241f");

  // 5. Oreja trasera (grande, puntiaguda, dorso canela-gris)
  c.fillStyle = "#b5784c";
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-12, -13);
  c.lineTo(-9, -29);
  c.lineTo(-3, -14);
  c.closePath();
  c.fill();
  c.stroke();

  // 6. Cabeza triangular afilada con hocico fino mirando a la izquierda
  c.fillStyle = "#ba8761";
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-34, -6);
  c.quadraticCurveTo(-26, -12, -18, -16);
  c.quadraticCurveTo(-8, -17, -6, -8);
  c.quadraticCurveTo(-6, 1, -16, 1);
  c.quadraticCurveTo(-26, 0, -34, -4);
  c.closePath();
  c.fill();

  // Mejilla y parte baja del hocico crema + coronilla gris
  c.save();
  c.clip();
  c.fillStyle = "#8a827a";
  c.beginPath();
  c.ellipse(-13, -14, 10, 5.5, -0.1, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#faf5ec";
  c.beginPath();
  c.moveTo(-35, -5);
  c.quadraticCurveTo(-24, -4, -17, -7);
  c.quadraticCurveTo(-11, -7, -6, -2);
  c.lineTo(-6, 4);
  c.lineTo(-35, 4);
  c.closePath();
  c.fill();
  c.restore();

  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-34, -6);
  c.quadraticCurveTo(-26, -12, -18, -16);
  c.quadraticCurveTo(-8, -17, -6, -8);
  c.quadraticCurveTo(-6, 1, -16, 1);
  c.quadraticCurveTo(-26, 0, -34, -4);
  c.closePath();
  c.stroke();

  // 7. Oreja delantera grande con interior crema rosado
  c.fillStyle = "#c98a5b";
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-20, -14);
  c.lineTo(-22, -31);
  c.lineTo(-11, -17);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#f7e3d4";
  c.beginPath();
  c.moveTo(-18.5, -16);
  c.lineTo(-20.2, -26.5);
  c.lineTo(-13.5, -18);
  c.closePath();
  c.fill();

  // 8. Naricita oscura, sonrisa sutil y ojo expresivo brillante
  c.fillStyle = "#1e1b18";
  c.beginPath();
  c.ellipse(-34, -5.2, 2.7, 2.1, -0.15, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#1e293b";
  c.beginPath();
  c.arc(-20.5, -9.8, 2.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.arc(-21.3, -10.6, 0.95, 0, Math.PI * 2);
  c.fill();

  c.restore();
  CLASSIC_FOX_BITMAP = off;
  return off;
}

function drawClassicFox(x, y, size) {
  const bmp = getCachedClassicFox();
  const dw = size * 1.72;
  const dh = dw * (bmp.height / bmp.width);
  ctx.drawImage(bmp, x - dw / 2, y - dh / 2, dw, dh);
}

let CLASSIC_CONDOR_BITMAP = null;
function getCachedClassicCondor() {
  if (CLASSIC_CONDOR_BITMAP) return CLASSIC_CONDOR_BITMAP;
  const off = document.createElement("canvas");
  off.width = 224;
  off.height = 176;
  const c = off.getContext("2d");
  c.save();
  c.scale(2, 2);
  c.translate(56, 46);
  c.lineJoin = "round";
  c.lineCap = "round";
  const INK = "#0f172a";

  // 1. Ala trasera (superior) amplia con plumas primarias "en dedos" características del cóndor
  c.fillStyle = "#171c26";
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-8, -3);
  c.bezierCurveTo(-2, -22, 12, -34, 28, -35);
  // 5 plumas primarias abiertas en la punta del ala
  c.lineTo(39, -37);
  c.lineTo(32, -31);
  c.lineTo(42, -31);
  c.lineTo(33, -26);
  c.lineTo(41, -24);
  c.lineTo(31, -21);
  c.lineTo(37, -17);
  c.lineTo(27, -15);
  c.quadraticCurveTo(18, -6, 6, 1);
  c.closePath();
  c.fill();
  c.stroke();

  // Banda blanca plateada inconfundible en el ala superior
  c.fillStyle = "#f8fafc";
  c.beginPath();
  c.moveTo(0, -8);
  c.quadraticCurveTo(12, -24, 27, -25);
  c.quadraticCurveTo(23, -15, 9, -4);
  c.closePath();
  c.fill();
  c.strokeStyle = "#cbd5e1";
  c.lineWidth = 1;
  c.stroke();

  // 2. Cola ancha en abanico con plumas marcadas
  c.fillStyle = "#1e2430";
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(14, 1);
  c.lineTo(40, 3);
  c.lineTo(42, 8);
  c.lineTo(39, 13);
  c.lineTo(35, 17);
  c.lineTo(13, 11);
  c.closePath();
  c.fill();
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,0.16)";
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(18, 5); c.lineTo(39, 7);
  c.moveTo(18, 8); c.lineTo(37, 12);
  c.stroke();

  // 3. Cuerpo aerodinámico oscuro planeando
  c.fillStyle = "#111620";
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.ellipse(1, 4, 19, 8.5, 0.08, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  // Brillo sutil azulado en el plumaje del lomo
  c.fillStyle = "rgba(148, 163, 184, 0.2)";
  c.beginPath();
  c.ellipse(2, 1, 13, 3.5, 0.05, 0, Math.PI * 2);
  c.fill();

  // 4. Ala delantera (inferior) desplegada hacia adelante/abajo con primarias abiertas
  c.fillStyle = "#1d2432";
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-6, 5);
  c.bezierCurveTo(-2, 18, 9, 29, 22, 33);
  c.lineTo(33, 36);
  c.lineTo(27, 29);
  c.lineTo(36, 29);
  c.lineTo(28, 23);
  c.lineTo(35, 21);
  c.lineTo(25, 17);
  c.quadraticCurveTo(16, 10, 9, 4);
  c.closePath();
  c.fill();
  c.stroke();

  // Parche blanco en el ala delantera
  c.fillStyle = "#f1f5f9";
  c.beginPath();
  c.moveTo(1, 9);
  c.quadraticCurveTo(12, 23, 24, 24);
  c.quadraticCurveTo(21, 16, 10, 7);
  c.closePath();
  c.fill();

  // 5. Collarín blanco mullido (plumas en nube alrededor del cuello)
  c.fillStyle = "#ffffff";
  c.strokeStyle = "#475569";
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(-15, -3, 5.2, 0, Math.PI * 2);
  c.arc(-13, 3, 5.5, 0, Math.PI * 2);
  c.arc(-18, 2, 5.2, 0, Math.PI * 2);
  c.arc(-16, 7, 4.8, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(-15.5, 2, 7.2, 8.8, -0.15, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // 6. Cuello y cabeza desnuda + cresta (carúncula) típica del cóndor andino macho
  c.fillStyle = "#6e4e54";
  c.strokeStyle = INK;
  c.lineWidth = 1.9;
  c.beginPath();
  c.ellipse(-26, -1, 8.8, 6.2, -0.08, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // Carúncula / cresta oscura carnosa sobre la frente
  c.fillStyle = "#52373d";
  c.beginPath();
  c.moveTo(-32, -5);
  c.bezierCurveTo(-31, -11.5, -24, -12, -21, -6.5);
  c.closePath();
  c.fill();
  c.stroke();

  // Pico ganchudo fuerte (base oscura, punta marfil-dorada)
  c.fillStyle = "#f5d076";
  c.strokeStyle = INK;
  c.lineWidth = 1.9;
  c.beginPath();
  c.moveTo(-33, -4);
  c.bezierCurveTo(-43, -4, -44, 3, -39, 7.5);
  c.quadraticCurveTo(-38, 2.5, -33, 2);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#52373d";
  c.beginPath();
  c.ellipse(-33.5, -1.2, 2.5, 2.8, 0, 0, Math.PI * 2);
  c.fill();

  // Ojo atento con brillo
  c.fillStyle = "#f59e0b";
  c.beginPath();
  c.arc(-27.2, -1.8, 2.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#0f172a";
  c.beginPath();
  c.arc(-27.4, -1.8, 1.3, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.arc(-27.9, -2.4, 0.55, 0, Math.PI * 2);
  c.fill();

  c.restore();
  CLASSIC_CONDOR_BITMAP = off;
  return off;
}

function drawClassicCondor(x, y, size) {
  const bmp = getCachedClassicCondor();
  const dw = size * 2.28;
  const dh = dw * (bmp.height / bmp.width);
  ctx.drawImage(bmp, x - dw / 2, y - dh / 2, dw, dh);
}

let CLASSIC_PUMA_BITMAP = null;
function getCachedClassicPuma() {
  if (CLASSIC_PUMA_BITMAP) return CLASSIC_PUMA_BITMAP;
  const off = document.createElement("canvas");
  off.width = 224;
  off.height = 160;
  const c = off.getContext("2d");
  c.save();
  c.scale(2, 2);
  c.translate(52, 44);
  c.lineJoin = "round";
  c.lineCap = "round";
  const INK = "#2b1d14";

  // 1. Cola larga y sinuosa en S con la inconfundible punta oscura del puma
  c.strokeStyle = INK;
  c.lineWidth = 8.4;
  c.beginPath();
  c.moveTo(21, 1);
  c.bezierCurveTo(33, 6, 36, 17, 45, 13);
  c.quadraticCurveTo(50, 10, 50, 3);
  c.stroke();

  c.strokeStyle = "#d4954c";
  c.lineWidth = 4.8;
  c.beginPath();
  c.moveTo(21, 1);
  c.bezierCurveTo(33, 6, 36, 17, 45, 13);
  c.quadraticCurveTo(49, 11, 49.5, 6);
  c.stroke();

  c.strokeStyle = "#2b1d14";
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(47.5, 11);
  c.quadraticCurveTo(50.5, 8.5, 50, 3);
  c.stroke();

  // Helper para patas felinas musculosas con garritas redondeadas
  const drawPumaLeg = (pts, fill, pawFill) => {
    c.fillStyle = fill;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    c.fill();
    c.stroke();
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const px = (last[0] + prev[0]) / 2;
    const py = Math.max(last[1], prev[1]);
    c.fillStyle = pawFill;
    c.beginPath();
    c.ellipse(px - 1.5, py, 4.4, 2.7, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  };

  // 2. Patas lejanas (tono más sombreado)
  drawPumaLeg([[-11, 8], [-4, 8], [-6, 25], [-12, 25]], "#b57835", "#e7cfa5");
  drawPumaLeg([[9, 7], [17, 7], [21, 16], [19, 25], [14, 25], [15, 16]], "#ad7131", "#e7cfa5");

  // 3. Cuerpo felino atlético (hombro marcado, cintura esbelta, ancas fuertes, sin manchas)
  c.fillStyle = "#da9c52";
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-22, -6);
  c.bezierCurveTo(-18, -14, -7, -14, 2, -10);
  c.bezierCurveTo(10, -9, 21, -11, 24, -2);
  c.bezierCurveTo(26, 6, 20, 12, 11, 12);
  c.bezierCurveTo(4, 12, 0, 10, -7, 11);
  c.bezierCurveTo(-16, 12, -23, 5, -22, -6);
  c.closePath();
  c.fill();

  // Sombreado dorsal cálido + pecho y vientre crema suave
  c.save();
  c.clip();
  c.fillStyle = "#b87933";
  c.beginPath();
  c.ellipse(3, -8, 22, 6, 0.04, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#f9ebd0";
  c.beginPath();
  c.ellipse(-16, 6, 8, 8, 0.25, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(2, 11.5, 16, 4.5, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-22, -6);
  c.bezierCurveTo(-18, -14, -7, -14, 2, -10);
  c.bezierCurveTo(10, -9, 21, -11, 24, -2);
  c.bezierCurveTo(26, 6, 20, 12, 11, 12);
  c.bezierCurveTo(4, 12, 0, 10, -7, 11);
  c.bezierCurveTo(-16, 12, -23, 5, -22, -6);
  c.closePath();
  c.stroke();

  // 4. Patas cercanas (delantera firme + trasera musculosa en ángulo felino)
  drawPumaLeg([[-18, 5], [-10, 6], [-13, 26], [-19, 26]], "#da9c52", "#f5e3c2");
  drawPumaLeg([[9, 4], [19, 4], [22, 14], [16, 26], [11, 26], [14, 15]], "#d19349", "#f5e3c2");

  // 5. Oreja trasera redondeada con dorso oscuro
  c.fillStyle = "#432818";
  c.strokeStyle = INK;
  c.lineWidth = 1.9;
  c.beginPath();
  c.ellipse(-16, -19, 4.2, 5, 0.2, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // 6. Cabeza felina noble y compacta mirando a la izquierda
  c.fillStyle = "#df9f55";
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-36, -9);
  c.bezierCurveTo(-35, -16, -27, -20, -19, -18);
  c.bezierCurveTo(-12, -16, -11, -7, -16, -2);
  c.bezierCurveTo(-22, 1, -31, 0, -35, -3);
  c.quadraticCurveTo(-37, -6, -36, -9);
  c.closePath();
  c.fill();

  // Hocico crema, mentón blanco y marca facial oscura típica del puma
  c.save();
  c.clip();
  c.fillStyle = "#c08039";
  c.beginPath();
  c.ellipse(-22, -17, 9, 4.5, -0.1, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#fcf1dc";
  c.beginPath();
  c.ellipse(-33, -5, 7, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(-26, -1, 7, 3.8, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.moveTo(-36, -9);
  c.bezierCurveTo(-35, -16, -27, -20, -19, -18);
  c.bezierCurveTo(-12, -16, -11, -7, -16, -2);
  c.bezierCurveTo(-22, 1, -31, 0, -35, -3);
  c.quadraticCurveTo(-37, -6, -36, -9);
  c.closePath();
  c.stroke();

  // 7. Oreja delantera redondeada con borde oscuro e interior crema
  c.fillStyle = "#c88940";
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(-22.5, -19, 4.5, 5.2, -0.22, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = "#f9e7ca";
  c.beginPath();
  c.ellipse(-23, -18.5, 2.3, 2.8, -0.22, 0, Math.PI * 2);
  c.fill();

  // 8. Nariz terracota-rosada, línea oscura del hocico, bigotitos y ojo ámbar felino
  c.fillStyle = "#9d4b40";
  c.strokeStyle = INK;
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-36.8, -8.5);
  c.lineTo(-33.5, -8.8);
  c.lineTo(-35.2, -5.8);
  c.closePath();
  c.fill();
  c.stroke();

  // Marca oscura lateral del hocico (rasgo distintivo del puma)
  c.strokeStyle = "#3b2314";
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(-35, -5.6);
  c.quadraticCurveTo(-32.5, -3.5, -29.5, -4.5);
  c.stroke();

  // Ojo dorado-ámbar con pupila nítida y brillo
  c.fillStyle = "#fbbf24";
  c.strokeStyle = INK;
  c.lineWidth = 1.3;
  c.beginPath();
  c.ellipse(-27.8, -11.2, 2.9, 2.4, -0.1, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = "#1e1b18";
  c.beginPath();
  c.ellipse(-28.1, -11.2, 1.2, 1.8, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.arc(-28.6, -12, 0.7, 0, Math.PI * 2);
  c.fill();

  c.restore();
  CLASSIC_PUMA_BITMAP = off;
  return off;
}

function drawClassicPuma(x, y, size) {
  const bmp = getCachedClassicPuma();
  const dw = size * 1.98;
  const dh = dw * (bmp.height / bmp.width);
  ctx.drawImage(bmp, x - dw / 2, y - dh / 2, dw, dh);
}

function renderBosque() {
  const P = N3,
    n = state.nature;
  drawPanel(P, "El Bosque Nativo", "🌲");

  ctx.fillStyle = "rgba(255,255,255,0.95)";
  rrect(P.x + 14, P.y + 26, P.w - 28, 24, 8);
  ctx.fill();
  texto(
    "🔥 Apagá incendios, limpiá el césped y conocé la fauna autóctona de San Luis",
    P.x + P.w / 2,
    P.y + 42,
    11.5,
    "#2b2b3d",
    "center",
    "800",
  );

  // Suelo del bosque con césped y claros naturales
  const fx = P.x + 14,
    fy = P.y + 56,
    fw = P.w - 28,
    fh = 192;
  ctx.fillStyle = "rgba(46, 125, 50, 0.42)";
  rrect(fx, fy, fw, fh, 14);
  ctx.fill();

  // Claros de césped más claros en el suelo donde puede caer basura
  ctx.fillStyle = "rgba(129, 199, 132, 0.35)";
  [
    { x: 186, y: 534, rx: 32, ry: 15 },
    { x: 320, y: 534, rx: 32, ry: 15 },
    { x: 145, y: 596, rx: 34, ry: 15 },
    { x: 286, y: 596, rx: 34, ry: 15 },
    { x: 422, y: 596, rx: 30, ry: 15 },
  ].forEach((cl) => {
    ctx.beginPath();
    ctx.ellipse(cl.x, cl.y, cl.rx, cl.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Sotobosque abundante: plantas nativas, helechos, tréboles y hongos (sin cereales)
  const forestPlants = [
    { e: "🌿", x: 48, y: 492, s: 17 },
    { e: "☘️", x: 92, y: 488, s: 15 },
    { e: "🌱", x: 148, y: 480, s: 15 },
    { e: "🌿", x: 206, y: 486, s: 17 },
    { e: "☘️", x: 268, y: 484, s: 15 },
    { e: "🌿", x: 326, y: 486, s: 17 },
    { e: "🌱", x: 386, y: 488, s: 15 },
    { e: "🌿", x: 448, y: 494, s: 17 },
    { e: "🍄", x: 88, y: 550, s: 14 },
    { e: "🌿", x: 222, y: 548, s: 17 },
    { e: "☘️", x: 284, y: 552, s: 15 },
    { e: "🍄", x: 416, y: 556, s: 14 },
    { e: "🌿", x: 48, y: 610, s: 18 },
    { e: "🌱", x: 112, y: 608, s: 15 },
    { e: "🌿", x: 180, y: 610, s: 17 },
    { e: "🌱", x: 250, y: 610, s: 16 },
    { e: "🌿", x: 324, y: 608, s: 17 },
    { e: "☘️", x: 392, y: 610, s: 15 },
  ];
  forestPlants.forEach((d) => emoji(d.e, d.x, d.y, d.s));

  // Árboles blocky estilo Roblox (15 árboles de bloques 3D)
  n.trees.forEach((t) => {
    drawBlockyTree(t);

    if (t.estado === "fuego") {
      barra(t.x - 28, t.y - 38, 56, 7, t.fireTimer / 14, "#ef4444");

      robloxCard(t.x - 36, t.y + 16, 72, 20, 6, "#0284c7", "#0c4a6e", "#075985", 2);
      texto("💧 ¡Apagar!", t.x, t.y + 30, 10.5, "#fff", "center", "900");

      addClickable({ x: t.x - 38, y: t.y - 38, w: 76, h: 76 }, () => {
        t.estado = "sano";
        t.fireTimer = 0;
        state.puntos += 12;
        state.progress.firesOut++;
        unlockAchievement("fire_hero");
        if (state.progress.firesOut >= 5) unlockAchievement("fire_expert");
        playSound("water");
        spawnParticles(t.x, t.y, 8, ["💧", "✨", "🌲"]);
        decir("🚒 ¡Apagaste el foco de incendio a tiempo! Salvaste el árbol y el hogar de Kimün.");
        showEduFact("fire");
        stats();
      });
    } else if (t.estado === "quemado") {
      const canReplant = state.compost > 0 || state.humus > 0;
      robloxCard(
        t.x - 40,
        t.y + 16,
        80,
        20,
        6,
        canReplant ? "#22c55e" : "#94a3b8",
        canReplant ? "#14532d" : "#475569",
        canReplant ? "#15803d" : "#64748b",
        2,
      );
      texto("🌱 Replantar", t.x, t.y + 30, 10.5, "#fff", "center", "900");

      addClickable({ x: t.x - 40, y: t.y - 24, w: 80, h: 66 }, () => {
        if (state.compost > 0 || state.humus > 0) {
          resetKimunError("burnedTreeNoCompost");
          if (state.compost > 0) state.compost--;
          else state.humus--;
          t.estado = "sano";
          state.puntos += 10;
          unlockAchievement("reforester");
          playSound("success");
          spawnParticles(t.x, t.y, 7, ["🌱", "🌲", "✨"]);
          decir("🌱 ¡Replantaste un árbol nativo usando abono de la Granja!");
          stats();
        } else {
          showHint(t.x, t.y, "Necesitás 1 Compost ♻️ o Humus 🪱");
          registerKimunError("burnedTreeNoCompost");
        }
      });
    }
  });

  // Fauna autóctona de San Luis (en el suelo con sombrita, la lechucita en las copas y el cóndor planeando arriba)
  n.fauna.forEach((an) => {
    if (an.perched && (!n.trees[an.treeIdx] || n.trees[an.treeIdx].estado !== "sano")) {
      return;
    }
    const bob = prefersReducedMotion
      ? 0
      : an.flying
        ? Math.sin(state.time * 2.2 + an.phase) * 5
        : Math.sin(state.time * 2.6 + an.phase) * 1.5;
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, an.fade);
    if (an.flying) {
      // Sombra suave del cóndor planeando proyectada sobre el bosque
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.beginPath();
      ctx.ellipse(an.x, an.y + 42, 18, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (!an.perched) {
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath();
      ctx.ellipse(an.x, an.y + an.size * 0.42, an.size * 0.52, an.size * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(an.x, an.y + bob);
    if (an.facing < 0) ctx.scale(-1, 1);
    if (!pixelSkin && an.emoji === "🦊") {
      drawClassicFox(0, 0, an.size + 4);
    } else if (!pixelSkin && an.emoji === "🦅") {
      drawClassicCondor(0, 0, an.size);
    } else if (!pixelSkin && an.emoji === "🐆") {
      drawClassicPuma(0, 0, an.size);
    } else {
      emoji(an.emoji, 0, 0, an.size);
    }
    ctx.restore();

    const hitR = an.flying ? 26 : Math.max(18, Math.round(an.size * 0.65));
    addClickable({ x: an.x - hitR, y: an.y + bob - hitR, w: hitR * 2, h: hitR * 2 }, () => {
      const nowMs = performance.now();
      const isDoubleTap = nowMs - (an.lastTap || 0) <= 480;
      an.lastTap = isDoubleTap ? 0 : nowMs;

      if (isDoubleTap) {
        // Doble clic / doble tap: abre el cartel con la ficha educativa + progreso de Naturalista
        playSound("water");
        spawnParticles(an.x, an.y + bob, 7, ["✨", "📖", an.emoji]);
        decir(an.ficha || an.msg, "#ffe082", 5500);
        const already = n.speciesDiscovered.has(an.nombre);
        if (!already) {
          n.speciesDiscovered.add(an.nombre);
          state.puntos += 10;
          if (an.nombre === "Lechucita serrana") unlockAchievement("friend_kimun");
          if (an.nombre === "Cóndor andino") unlockAchievement("high_bird");
          if (an.nombre === "Puma") unlockAchievement("apex_predator");
          if (
            n.speciesDiscovered.has("Venado de las Pampas") &&
            n.speciesDiscovered.has("Zorro gris serrano") &&
            n.speciesDiscovered.has("Comadreja overa") &&
            n.speciesDiscovered.has("Tortuga terrestre argentina")
          ) {
            unlockAchievement("tracker");
          }
          if (n.speciesDiscovered.size >= n.fauna.length) {
            state.puntos += 40;
            unlockAchievement("naturalist");
          }
          stats();
        }
        openFaunaModal(an);
      } else {
        // Un clic: saludo rápido y amigable (sin demora)
        playSound("pop");
        spawnParticles(an.x, an.y + bob, 4, ["✨", "🍃", an.emoji]);
        const discovered = n.speciesDiscovered.has(an.nombre);
        showHint(
          an.x,
          an.y + bob - 12,
          discovered
            ? `${an.emoji} ${an.nombre}`
            : `${an.emoji} ${an.nombre} · (2x: ficha)`,
        );
        decir(an.msg);
      }
      if (!an.flying && !isDoubleTap) {
        // Después de saludarte, espera un poquito (4s) así te da tiempo de sobra al doble tap
        an.moveTimer = Math.max(an.moveTimer, 4);
      }
    });
  });

  // Residuos tirados en los claros de césped (pequeños y proporcionados respecto a los árboles)
  n.forestTrash.forEach((ft, idx) => {
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.beginPath();
    ctx.arc(ft.x, ft.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e53935";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    emoji(ft.icon, ft.x, ft.y, 17);

    addClickable({ x: ft.x - 19, y: ft.y - 19, w: 38, h: 38 }, () => {
      const liveIdx = n.forestTrash.indexOf(ft);
      if (liveIdx === -1) return;
      n.forestTrash.splice(liveIdx, 1);
      collectToTrashBag(ft);
      if (window.KimunClassroom) window.KimunClassroom.onSoloNatureClean();
      state.puntos += 5;
      playSound("pop");
      spawnParticles(ft.x, ft.y, 6, ["🎒", "🍃", "✨"]);
      decir(`🌲 ¡Levantaste ${ft.icon} del césped! Guardado en tu 🎒 bolsa de reciclaje.`);
      stats();
    });
  });

  const healthyCount = n.trees.filter((t) => t.estado === "sano").length;
  const faunaCount = n.speciesDiscovered ? n.speciesDiscovered.size : 0;
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  rrect(P.x + 14, P.y + P.h - 34, P.w - 28, 24, 8);
  ctx.fill();
  texto(
    `🌲 Árboles: ${healthyCount}/${n.trees.length}  ·  🐾 Fichas: ${faunaCount}/${n.fauna.length}  ·  🎒 Bolsa: ${getTrashBagCount()}`,
    P.x + P.w / 2,
    P.y + P.h - 17,
    11.5,
    "#2b2b3d",
    "center",
    "800",
  );
}

function renderRainOverlay() {
  const n = state.nature;
  if (!n.isRaining) return;

  ctx.save();
  // Tinte atmosférico suave sobre toda la vista de Naturaleza
  ctx.fillStyle =
    n.rainType === "clean"
      ? "rgba(21, 101, 192, 0.14)"
      : "rgba(69, 90, 100, 0.22)";
  ctx.fillRect(0, N_SKY.y + N_SKY.h, W, H - (N_SKY.y + N_SKY.h));

  // Gotas de lluvia cayendo desde el cielo
  ctx.strokeStyle =
    n.rainType === "clean"
      ? "rgba(225, 245, 254, 0.72)"
      : "rgba(207, 216, 220, 0.62)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  n.rainDrops.forEach((drop) => {
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - drop.len * 0.22, drop.y + drop.len);
  });
  ctx.stroke();
  ctx.restore();
}

function renderNature() {
  stationButtons.length = 0;
  clickableAreas.length = 0;
  paintChecker(NATURE_PATTERN, NATURE_CLASSIC);
  if (!isHighContrastMode()) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
    ctx.fillRect(0, 0, W, H);
  }

  renderCicloAgua();
  renderRio();
  renderDique();
  renderBosque();
  renderPolinizadores();
  renderRainOverlay();
}

function getAnimalNextAction(a) {
  if (a.hasPoop) return "poop";
  const foodKey = a.type === "conejo" ? "verduras" : "cereales";
  const needs = [
    { key: "food", val: a.food, canDo: state[foodKey] > 0 },
    { key: "water", val: a.water, canDo: true },
    { key: "clean", val: a.clean, canDo: true },
  ].filter((n) => n.val < 90);

  if (needs.length > 0) {
    needs.sort((x, y) => x.val - y.val);
    // Si le falta comida pero no tenemos aún, permitimos hidratar o cepillar primero sin trabar al jugador
    const actionable = needs.find((n) => n.canDo) || needs[0];
    return actionable.key;
  }
  if (a.wool) return a.type === "gallina" ? "egg" : "shear";
  return "pet";
}

function renderCorral() {
  drawPanel(P1, "Corral", "🐑", "rgba(255, 250, 238, 0.48)", 165);
  drawPanelHintPill(P1.x + 194, P1.y - 12, 260, "Tocá cada animal para cuidarlo");

  // Cercas rústicas de madera sutiles en el fondo del corral
  ctx.fillStyle = "rgba(141, 110, 99, 0.25)";
  rrect(P1.x + 12, P1.y + 34, P1.w - 24, 5, 2.5);
  ctx.fill();
  rrect(P1.x + 12, P1.y + 188, P1.w - 24, 4, 2);
  ctx.fill();

  state.animals.forEach((a, i) => {
    const r = animalRect(i);
    const shakeX =
      a.shake > 0 && !prefersReducedMotion
        ? Math.sin(state.time * 40) * 4
        : 0;
    const bob = prefersReducedMotion
      ? 0
      : Math.sin(state.time * 2 + a.bobOffset) * 2;
    const nextAction = getAnimalNextAction(a);
    const isProductReady = nextAction === "egg" || nextAction === "shear";
    const qty = a.count || 1;

    // Tarjeta principal
    robloxCard(
      r.x,
      r.y,
      r.w,
      r.h,
      13,
      isProductReady ? "#fffbe6" : "#fffcf5",
      isProductReady ? "#b45309" : "#1e293b",
      "rgba(15,23,42,0.22)",
      3.5,
    );

    // Cabecera sutil de tarjeta
    ctx.fillStyle = isProductReady ? "rgba(250, 204, 21, 0.25)" : "rgba(74, 222, 128, 0.2)";
    rrect(r.x + 2, r.y + 2, r.w - 4, 26, 10);
    ctx.fill();
    texto(a.nombre, r.x + 12, r.y + 20, 14.5, "#1e293b", "left", "900");

    const avg = (a.food + a.water + a.clean) / 3;
    emoji(moodFace(avg), r.x + r.w - 18, r.y + 15, 19);

    // Medallón circular detrás del animal
    ctx.fillStyle = isProductReady ? "#fff3c4" : "#eef6e6";
    ctx.beginPath();
    ctx.arc(r.x + 41, r.y + 66, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isProductReady ? "rgba(232, 185, 35, 0.45)" : "rgba(76, 175, 80, 0.22)";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.save();
    ctx.translate(r.x + 41 + shakeX, r.y + 65 + bob);
    emoji(a.emoji, 0, 0, 42);
    ctx.restore();

    // Cantidad de animales debajo de su imagen (x1, x2, ...)
    ctx.fillStyle = qty > 1 ? "#dcfce7" : "#f3ead4";
    rrect(r.x + 22, r.y + 98, 38, 19, 9);
    ctx.fill();
    ctx.strokeStyle = qty > 1 ? "#2e7d32" : "#cbb88c";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    texto(`x${qty}`, r.x + 41, r.y + 112, 11.5, qty > 1 ? "#1b5e20" : "#4a3720", "center", "900");

    const bx = r.x + 80;
    emoji(a.type === "conejo" ? "🥕" : "🌾", bx, r.y + 46, 15);
    barra(bx + 17, r.y + 41, 108, 10, a.food / 100, moodColor(a.food));
    emoji("💧", bx, r.y + 66, 15);
    barra(bx + 17, r.y + 61, 108, 10, a.water / 100, moodColor(a.water));
    emoji("🧼", bx, r.y + 86, 15);
    barra(bx + 17, r.y + 81, 108, 10, a.clean / 100, moodColor(a.clean));

    const actionEmoji =
      nextAction === "poop"
        ? "💩"
        : nextAction === "food"
          ? a.type === "conejo"
            ? "🥕"
            : "🌾"
          : nextAction === "water"
            ? "💧"
            : nextAction === "clean"
              ? "🧼"
              : nextAction === "egg"
                ? "🥚"
                : nextAction === "shear"
                  ? "✂️"
                  : "❤️";

    if (nextAction === "poop") {
      const pb = prefersReducedMotion ? 0 : Math.sin(state.time * 8) * 3;
      ctx.fillStyle = "rgba(139, 90, 43, 0.22)";
      ctx.beginPath();
      ctx.arc(r.x + r.w - 26, r.y + r.h - 20, 16, 0, Math.PI * 2);
      ctx.fill();
      emoji("💩", r.x + r.w - 26, r.y + r.h - 21 + pb, 22);
    } else {
      const btnBg =
        isProductReady
          ? "#fff3c4"
          : nextAction === "water"
            ? "#e1f5fe"
            : nextAction === "clean"
              ? "#e8f5e9"
              : nextAction === "food"
                ? "#fff3e0"
                : "#fce4ec";
      const btnStroke =
        isProductReady
          ? "#e8b923"
          : nextAction === "water"
            ? "#29b6f6"
            : nextAction === "clean"
              ? "#66bb6a"
              : nextAction === "food"
                ? "#ff9800"
                : "#f48fb1";
      ctx.fillStyle = btnBg;
      rrect(r.x + r.w - 44, r.y + r.h - 30, 36, 23, 8);
      ctx.fill();
      ctx.strokeStyle = btnStroke;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      emoji(actionEmoji, r.x + r.w - 26, r.y + r.h - 18.5, 16);
    }
  });
}

function renderHuerta() {
  drawPanel(P2, "Huerta", "🥕", "rgba(246, 253, 240, 0.44)", 165);

  if (state.soilMoistureCharges > 0) {
    ctx.fillStyle = "rgba(225, 245, 254, 0.96)";
    rrect(P2.x + P2.w - 195, P2.y - 15, 180, 34, 17);
    ctx.fill();
    ctx.strokeStyle = "#29b6f6";
    ctx.lineWidth = 2;
    ctx.stroke();
    texto(
      `🌧️ Tierra húmeda x${state.soilMoistureCharges}`,
      P2.x + P2.w - 105,
      P2.y + 8,
      13,
      "#0277bd",
      "center",
      "900",
    );
  } else {
    drawPanelHintPill(P2.x + 194, P2.y - 12, 260, "Plantá, regá 💧 y cosechá");
  }

  // Marcos de canteros para las 2 secciones de la huerta
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  rrect(P2.x + 12, P2.y + 34, P2.w - 24, 212, 13);
  ctx.fill();
  ctx.strokeStyle = "rgba(139, 90, 43, 0.22)";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  rrect(P2.x + 12, P2.y + 250, P2.w - 24, 210, 13);
  ctx.fill();
  ctx.strokeStyle = "rgba(139, 90, 43, 0.22)";
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Píldoras de título por sección
  ctx.fillStyle = "#fff8e1";
  rrect(P2.x + 20, P2.y + 42, 190, 26, 9);
  ctx.fill();
  ctx.strokeStyle = "#ffcc80";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  texto("🍎 Frutas y Verduras", P2.x + 115, P2.y + 59, 13.5, "#6d4c41", "center", "900");

  ctx.fillStyle = "#f1f8e9";
  rrect(P2.x + 20, P2.y + 257, 190, 26, 9);
  ctx.fill();
  ctx.strokeStyle = "#aed581";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  texto("🌾 Cereales y Forraje", P2.x + 115, P2.y + 274, 13.5, "#33691e", "center", "900");

  state.plots.forEach((p, i) => {
    const r = plotRect(i);
    let shakeX = 0;
    if (p.shake > 0 && !prefersReducedMotion) {
      shakeX = Math.sin(state.time * 50) * 6 * p.shake;
    }
    ctx.save();
    ctx.translate(shakeX, 0);
    const isMoist = p.estado === "vacio" && state.soilMoistureCharges > 0;
    const isDry = p.estado === "creciendo" && p.agua < 0.25;
    const isReady = p.estado === "listo" && p.crop;

    if (!pixelSkin) {
      // Cantero clásico suave
      ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
      rrect(r.x, r.y + 2, r.w, r.h, 11);
      ctx.fill();
      ctx.fillStyle = isMoist ? "#543217" : "#7c4d25";
      rrect(r.x, r.y, r.w, r.h, 11);
      ctx.fill();
      ctx.fillStyle = isMoist ? "#422510" : "#6b411e";
      rrect(r.x + 4, r.y + 38, r.w - 8, r.h - 42, 8);
      ctx.fill();
      ctx.strokeStyle = "#9c6633";
      ctx.lineWidth = 2;
      rrect(r.x, r.y, r.w, r.h, 11);
      ctx.stroke();
    } else {
      // Cantero de madera pixel-art con surcos de tierra labrada estilo Stardew Valley
      const px = Math.round(r.x), py = Math.round(r.y), pw = Math.round(r.w), ph = Math.round(r.h);
      ctx.fillStyle = "#3b2314";
      ctx.fillRect(px + 3, py + 3, pw, ph);
      // Marco de tablones de madera
      ctx.fillStyle = "#a46a38";
      ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = "#c48a52";
      ctx.fillRect(px + 2, py + 2, pw - 4, 3);
      ctx.strokeStyle = "#4a2810";
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
      // Clavitos pixelados en las 4 esquinas
      ctx.fillStyle = "#4a2810";
      ctx.fillRect(px + 2, py + 2, 4, 4);
      ctx.fillRect(px + pw - 6, py + 2, 4, 4);
      ctx.fillRect(px + 2, py + ph - 6, 4, 4);
      ctx.fillRect(px + pw - 6, py + ph - 6, 4, 4);
      // Tierra labrada pixelada con surcos horizontales
      const soilTop = isMoist ? "#4d2c14" : "#7b4c24";
      const soilGroove = isMoist ? "#381e0c" : "#5e3616";
      ctx.fillStyle = soilTop;
      ctx.fillRect(px + 6, py + 6, pw - 12, ph - 12);
      ctx.fillStyle = soilGroove;
      for (let sy = py + 14; sy < py + ph - 10; sy += 12) {
        ctx.fillRect(px + 10, sy, pw - 20, 3);
      }
      // Terroncitos de 3x3 px
      ctx.fillStyle = isMoist ? "#693e1e" : "#966033";
      ctx.fillRect(px + 14, py + 10, 3, 3);
      ctx.fillRect(px + pw - 22, py + 22, 3, 3);
      ctx.fillRect(px + 28, py + ph - 16, 3, 3);
    }

    if (isReady) {
      const pulse = 0.65 + 0.35 * Math.sin(state.time * 5 + i);
      ctx.strokeStyle = `rgba(200, 255, 158, ${pulse})`;
      ctx.lineWidth = 3;
      rrect(r.x, r.y, r.w, r.h, 11);
      ctx.stroke();
    } else if (isDry) {
      ctx.strokeStyle = "#ffb300";
      ctx.lineWidth = 2.5;
      rrect(r.x, r.y, r.w, r.h, 11);
      ctx.stroke();
    }

    if (p.estado === "vacio") {
      emoji(isMoist ? "💧" : "🌱", r.x + r.w / 2, r.y + 25, 22);
      ctx.fillStyle = isMoist ? "rgba(41, 182, 246, 0.28)" : "rgba(0, 0, 0, 0.22)";
      rrect(r.x + 22, r.y + 47, r.w - 44, 22, 7);
      ctx.fill();
      texto(isMoist ? "Plantar ✨" : "Plantar", r.x + r.w / 2, r.y + 62, 13, "#fff3e0", "center", "800");
    }
    if (p.estado === "creciendo" && p.crop) {
      const icon = p.growth >= 0.95 ? p.crop.emoji : p.growth > 0.55 ? "🌿" : "🌱";
      // Barra superior: Agua (azul / naranja si está seca)
      barra(r.x + 10, r.y + 7, r.w - 20, 5, p.agua, isDry ? "#ff9800" : "#4fc3f7");
      // Segunda barra: Crecimiento del cultivo (verde)
      barra(r.x + 10, r.y + 15, r.w - 20, 5, p.growth, "#8bc34a");
      emoji(icon, r.x + r.w / 2, r.y + 35, 22);
      ctx.fillStyle = isDry ? "rgba(230, 81, 0, 0.45)" : "rgba(0, 0, 0, 0.25)";
      rrect(r.x + 12, r.y + 52, r.w - 24, 20, 6);
      ctx.fill();
      texto(
        isDry ? "¡Regar ya! 💧" : `Regar 💧 ${Math.round(p.growth * 100)}%`,
        r.x + r.w / 2,
        r.y + 66,
        11.5,
        isDry ? "#ffe082" : "#fff3e0",
        "center",
        "900",
      );
    }
    if (isReady) {
      const readyBob = prefersReducedMotion ? 0 : Math.sin(state.time * 5 + i) * 2.5;
      ctx.fillStyle = "rgba(255, 248, 225, 0.24)";
      ctx.beginPath();
      ctx.arc(r.x + r.w / 2, r.y + 25, 19, 0, Math.PI * 2);
      ctx.fill();
      emoji(p.crop.emoji, r.x + r.w / 2, r.y + 25 + readyBob, 28);
      ctx.fillStyle = "#2e7d32";
      rrect(r.x + 12, r.y + 50, r.w - 24, 22, 7);
      ctx.fill();
      texto(`Cosechar +${p.crop.yield} ✨`, r.x + r.w / 2, r.y + 65, 12, "#ffffff", "center", "900");
    }
    ctx.restore();
  });
}

function renderReciclaje() {
  drawPanel(P3_rec, "Reciclaje", "♻️", "rgba(240, 252, 246, 0.56)", 180);
  const totalBag = getTrashBagCount();
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  rrect(P3_rec.x + P3_rec.w - 155, P3_rec.y - 15, 140, 34, 17);
  ctx.fill();
  ctx.strokeStyle = totalBag > 0 ? "#66bb6a" : "rgba(0,0,0,0.12)";
  ctx.lineWidth = 2;
  ctx.stroke();
  texto(
    `🎒 Bolsa: ${totalBag}`,
    P3_rec.x + P3_rec.w - 85,
    P3_rec.y + 8,
    14,
    totalBag > 0 ? "#2e7d32" : "#757575",
    "center",
    "900",
  );

  if (state.trash) {
    const itemBoxY = P3_rec.y + 38;
    // Sombra + pedestal del residuo a clasificar
    ctx.fillStyle = "rgba(0, 0, 0, 0.1)";
    rrect(TRASH_X + 2, itemBoxY + 4, 90, 84, 16);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    rrect(TRASH_X, itemBoxY, 90, 84, 16);
    ctx.fill();
    ctx.strokeStyle = "#4caf50";
    ctx.lineWidth = 3;
    ctx.stroke();

    const itemBob = prefersReducedMotion ? 0 : Math.sin(state.time * 4) * 2.5;
    emoji(state.trash.icon, TRASH_X + 45, itemBoxY + 42 + itemBob, 46);

    // Píldora limpia con la consigna
    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    rrect(P3_rec.x + 76, P3_rec.y + 131, P3_rec.w - 152, 24, 9);
    ctx.fill();
    texto(
      "👇 Tocá el tacho correcto para clasificar",
      P3_rec.x + P3_rec.w / 2,
      P3_rec.y + 147,
      13,
      "#2b2b3d",
      "center",
      "900",
    );
  } else if (state.trashBag.length > 0 || state.trashTimer > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    rrect(P3_rec.x + 52, P3_rec.y + 72, P3_rec.w - 104, 42, 12);
    ctx.fill();
    texto(
      "✨ ¡Excelente! Sacando próximo residuo...",
      P3_rec.x + P3_rec.w / 2, P3_rec.y + 98,
      14, "#2e7d32", "center", "900",
    );
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    rrect(P3_rec.x + 22, P3_rec.y + 54, P3_rec.w - 44, 72, 14);
    ctx.fill();
    ctx.strokeStyle = "#a5d6a7";
    ctx.lineWidth = 2;
    ctx.stroke();
    texto(
      "🎒 ¡Tu bolsa de clasificación está vacía!",
      P3_rec.x + P3_rec.w / 2, P3_rec.y + 82,
      14, "#2e7d32", "center", "900",
    );
    texto(
      "Juntá residuos en Naturaleza 🏞️ o cosechá en la Huerta 🥕",
      P3_rec.x + P3_rec.w / 2, P3_rec.y + 106,
      12, "#455a64", "center", "800",
    );
  }

  // 5 Tachos de reciclaje 3D estilo Roblox con borde cartoon, tapa y emblema
  BINS.forEach((b, i) => {
    const r = binRect(i);
    let shakeX = 0;
    if (state.binShake && state.binShake[i] > 0 && !prefersReducedMotion) {
      shakeX = Math.sin(state.time * 50) * 6 * state.binShake[i];
    }
    ctx.save();
    ctx.translate(shakeX, 0);

    if (!pixelSkin) {
      // Tacho clásico redondeado y suave
      ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
      rrect(r.x, r.y + 7, r.w, r.h - 4, 14);
      ctx.fill();
      ctx.fillStyle = b.color;
      rrect(r.x, r.y + 4, r.w, r.h - 4, 14);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      rrect(r.x + 4, r.y + 8, r.w - 8, 10, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 1.5;
      rrect(r.x, r.y + 4, r.w, r.h - 4, 14);
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath();
      ctx.arc(r.x + r.w / 2, r.y + 46, 21, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tacho pixel-art con bordes nítidos, tapa pixelada y brillo vertical
      const px = Math.round(r.x), py = Math.round(r.y), pw = Math.round(r.w), ph = Math.round(r.h);
      ctx.fillStyle = "rgba(43, 29, 20, 0.34)";
      ctx.fillRect(px + 3, py + 11, pw, ph - 8);

      ctx.fillStyle = b.color;
      ctx.fillRect(px, py + 8, pw, ph - 8);
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.fillRect(px + 5, py + 18, 6, ph - 26);
      ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
      ctx.fillRect(px + pw - 8, py + 18, 6, ph - 22);
      ctx.strokeStyle = "#2b1d14";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 1, py + 9, pw - 2, ph - 10);

      // Tapa pixelada + manija
      ctx.fillStyle = b.color;
      ctx.fillRect(px - 2, py + 3, pw + 4, 10);
      ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
      ctx.fillRect(px, py + 5, pw, 3);
      ctx.strokeStyle = "#2b1d14";
      ctx.lineWidth = 2;
      ctx.strokeRect(px - 1, py + 4, pw + 2, 8);
      ctx.fillStyle = "#2b1d14";
      ctx.fillRect(Math.round(px + pw / 2 - 10), py, 20, 4);

      // Placa cuadrada pergamino para el ícono
      ctx.fillStyle = "#fdf5dc";
      ctx.fillRect(Math.round(px + pw / 2 - 20), py + 26, 40, 38);
      ctx.strokeStyle = "#2b1d14";
      ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(px + pw / 2 - 19), py + 27, 38, 36);
    }

    emoji(b.icon, r.x + r.w / 2, r.y + 46, 27);
    texto(b.nombre, r.x + r.w / 2, r.y + 84, 12.5, "#ffffff", "center", "900");
    ctx.restore();
  });
}

function renderLumbricario() {
  drawPanel(P3_lomb, "Lombricompostera", "🪱", "rgba(255, 248, 240, 0.65)", 230);
  drawPanelHintPill(P3_lomb.x + 256, P3_lomb.y - 12, 198, "Alimentá 🍃 → Juntá Humus");

  // Tarjeta blanca limpia para los controles de la izquierda (Compost + Abono especial de conejo)
  const cardX = P3_lomb.x + 12,
    cardY = P3_lomb.y + 24,
    cardW = 172,
    cardH = 124;
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
  rrect(cardX, cardY, cardW, cardH, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(139, 90, 43, 0.22)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const cardCX = cardX + cardW / 2;
  texto(
    `Orgánicos: ${Math.round(state.wormFood)}%`,
    cardCX,
    cardY + 17,
    12.5,
    "#2b2b3d",
    "center",
    "900",
  );
  barra(cardX + 12, cardY + 23, cardW - 24, 9, state.wormFood / 100, "#7cb342");
  texto(
    `🪱 ${state.humus}  ·  🐰 Abono: ${state.abonoConejo}`,
    cardCX,
    cardY + 46,
    11.5,
    "#2e7d32",
    "center",
    "900",
  );

  // Botón 1: Alimentar lombrices con 1 Compost común (+30%)
  const hcLomb = isHighContrastMode();
  const btnW = 156, btnH = 26;
  const btnX = cardCX - btnW / 2;
  const btnY = cardY + 54;
  const canFeedWorms = state.compost > 0 && !state.wormsReady;
  ctx.fillStyle = hcLomb
    ? canFeedWorms ? "#000000" : "#e2e8f0"
    : canFeedWorms ? "#388e3c" : "#90a4ae";
  rrect(btnX, btnY, btnW, btnH, 7);
  ctx.fill();
  ctx.strokeStyle = hcLomb
    ? canFeedWorms ? "#ffe600" : "#000000"
    : canFeedWorms ? "#2e7d32" : "rgba(0,0,0,0.12)";
  ctx.lineWidth = hcLomb ? 2.5 : 1.6;
  ctx.stroke();
  texto(
    "🍃 Compost (-1♻️ +30%)",
    cardCX,
    btnY + 17,
    11.2,
    hcLomb ? (canFeedWorms ? "#ffe600" : "#000000") : "#ffffff",
    "center",
    "900",
  );

  addClickable({ x: btnX, y: btnY, w: btnW, h: btnH }, () => {
    if (state.wormsReady) {
      showHint(btnX + btnW / 2, btnY, "¡Ya está listo! Tocá el cajón para juntar Humus 🪱");
      return;
    }
    if (state.compost > 0) {
      resetKimunError("wormNotReady");
      resetKimunError("plantNoCompost");
      state.compost--;
      addWormFood(30);
      playSound("pop");
      spawnParticles(BOX_X + BOX_W / 2, BOX_Y + BOX_H / 2, 5, ["🍃", "🪱", "✨"]);
      decir("🪱 ¡Alimentaste a las lombrices con 1 Compost! (+30% orgánicos)");
      stats();
    } else {
      showHint(btnX + btnW / 2, btnY, "Te falta compost ♻️ (limpiá 💩 o reciclá)");
      registerKimunError("plantNoCompost");
    }
  });

  // Fila 2: Elegir qué hacer con el Abono de conejo 🐰 (x2 en Humus o x2 en Compost; también se vende en Mercado)
  const rBtnY = cardY + 86;
  const rBtnH = 28;
  const rGap = 6;
  const rBtnW = (btnW - rGap) / 2;

  const canRabbitWorm = state.abonoConejo > 0 && !state.wormsReady;
  ctx.fillStyle = hcLomb
    ? canRabbitWorm ? "#000000" : "#e2e8f0"
    : canRabbitWorm ? "#7b1fa2" : "#b0bec5";
  rrect(btnX, rBtnY, rBtnW, rBtnH, 7);
  ctx.fill();
  ctx.strokeStyle = hcLomb
    ? canRabbitWorm ? "#ffe600" : "#000000"
    : canRabbitWorm ? "#4a148c" : "rgba(0,0,0,0.12)";
  ctx.lineWidth = hcLomb ? 2.5 : 1.6;
  ctx.stroke();
  texto(
    "🐰 +60%🪱",
    btnX + rBtnW / 2,
    rBtnY + 18,
    11.2,
    hcLomb ? (canRabbitWorm ? "#ffe600" : "#000000") : "#ffffff",
    "center",
    "900",
  );

  addClickable({ x: btnX, y: rBtnY, w: rBtnW, h: rBtnH }, () => {
    if (state.wormsReady) {
      showHint(btnX + rBtnW / 2, rBtnY, "¡Ya está listo! Tocá el cajón para juntar Humus 🪱");
      return;
    }
    if (state.abonoConejo > 0) {
      resetKimunError("wormNotReady");
      state.abonoConejo--;
      addWormFood(60);
      playSound("success");
      spawnParticles(BOX_X + BOX_W / 2, BOX_Y + BOX_H / 2, 7, ["🐰", "🪱", "✨"]);
      decir("🐰 ¡Usaste 1 Abono de conejo en las lombrices! Vale el doble: +60% orgánicos para Humus.");
      stats();
    } else {
      showHint(btnX + rBtnW / 2, rBtnY, "Juntá 💩 del Conejo 🐰 en el Corral");
    }
  });

  const cBtnX = btnX + rBtnW + rGap;
  const canRabbitCompost = state.abonoConejo > 0;
  ctx.fillStyle = hcLomb
    ? canRabbitCompost ? "#000000" : "#e2e8f0"
    : canRabbitCompost ? "#ef6c00" : "#b0bec5";
  rrect(cBtnX, rBtnY, rBtnW, rBtnH, 7);
  ctx.fill();
  ctx.strokeStyle = hcLomb
    ? canRabbitCompost ? "#ffe600" : "#000000"
    : canRabbitCompost ? "#e65100" : "rgba(0,0,0,0.12)";
  ctx.lineWidth = hcLomb ? 2.5 : 1.6;
  ctx.stroke();
  texto(
    "🐰 +4♻️",
    cBtnX + rBtnW / 2,
    rBtnY + 18,
    11.2,
    hcLomb ? (canRabbitCompost ? "#ffe600" : "#000000") : "#ffffff",
    "center",
    "900",
  );

  addClickable({ x: cBtnX, y: rBtnY, w: rBtnW, h: rBtnH }, () => {
    if (state.abonoConejo > 0) {
      resetKimunError("plantNoCompost");
      resetKimunError("burnedTreeNoCompost");
      state.abonoConejo--;
      state.compost += 4;
      state.puntos += 5;
      playSound("success");
      spawnParticles(cBtnX + rBtnW / 2, rBtnY, 6, ["🐰", "♻️", "✨"]);
      decir("🐰 ¡Convertiste 1 Abono de conejo en +4 Compost ♻️ súper fértil para la Huerta!");
      stats();
    } else {
      showHint(cBtnX + rBtnW / 2, rBtnY, "Juntá 💩 del Conejo 🐰 en el Corral");
    }
  });

  // Cajón de madera ilustrado con tierra rica en humus
  ctx.fillStyle = "rgba(0, 0, 0, 0.14)";
  rrect(BOX_X - 2, BOX_Y + 2, BOX_W + 4, BOX_H + 4, 13);
  ctx.fill();

  ctx.fillStyle = "#8d5b34";
  rrect(BOX_X - 4, BOX_Y - 4, BOX_W + 8, BOX_H + 8, 13);
  ctx.fill();
  ctx.strokeStyle = "#5d3a1f";
  ctx.lineWidth = 2;
  ctx.stroke();

  const soilGrad = ctx.createLinearGradient(BOX_X, BOX_Y, BOX_X, BOX_Y + BOX_H);
  soilGrad.addColorStop(0, "#4e342e");
  soilGrad.addColorStop(1, "#321f1a");
  ctx.fillStyle = soilGrad;
  rrect(BOX_X, BOX_Y, BOX_W, BOX_H, 9);
  ctx.fill();

  // Granitos de tierra fértil
  ctx.fillStyle = "rgba(255, 224, 178, 0.14)";
  for (let s = 0; s < 14; s++) {
    const sx = BOX_X + 14 + ((s * 37) % (BOX_W - 28));
    const sy = BOX_Y + 12 + ((s * 29) % (BOX_H - 24));
    ctx.beginPath();
    ctx.arc(sx, sy, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  state.wormDebris.forEach((d) => {
    if (d.timer > 0) {
      const dx = BOX_X + d.x * BOX_W;
      const dy = BOX_Y + d.y * BOX_H;
      let alpha = 0.85;
      if (d.timer < 1) alpha = Math.max(0, d.timer * 0.85);
      if (d.timer > 6) alpha = Math.min(0.85, (7 - d.timer) * 0.85);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(dx, dy);
      ctx.rotate(d.rot);
      emoji(d.emoji, 0, 0, 21);
      ctx.restore();
    }
  });

  state.worms.forEach((w) => emoji("🪱", w.x, w.y, 22));
  if (state.wormsReady) {
    const pulse = 0.35 + 0.25 * Math.sin(state.time * 6);
    ctx.fillStyle = `rgba(76, 175, 80, ${pulse})`;
    rrect(BOX_X, BOX_Y, BOX_W, BOX_H, 9);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
    rrect(BOX_X + 24, BOX_Y + BOX_H / 2 - 15, BOX_W - 48, 30, 10);
    ctx.fill();
    texto(
      "✨ ¡Tocá para juntar Humus! 🪱",
      BOX_X + BOX_W / 2, BOX_Y + BOX_H / 2 + 5,
      13, "#2e7d32", "center", "900",
    );
  }
}

function assignPollinatorToFlower(pollinator, preferredFlowerIdx = null) {
  const closedIndices = state.flowers
    .map((f, idx) => (f.estado === "cerrada" ? idx : -1))
    .filter((idx) => idx !== -1);
  if (closedIndices.length === 0) {
    showHint(pollinator.x, pollinator.y, "¡Todas las flores ya están polinizadas! 🌸");
    return;
  }
  const targetIdx =
    preferredFlowerIdx !== null && state.flowers[preferredFlowerIdx].estado === "cerrada"
      ? preferredFlowerIdx
      : closedIndices[Math.floor(Math.random() * closedIndices.length)];
  pollinator.target = targetIdx;
  playSound("buzz");
  spawnParticles(pollinator.x, pollinator.y, 4, ["✨", pollinator.emoji]);
  decir(`${pollinator.emoji} ¡Volando a polinizar la flor!`);
  showEduFact("pollination");
}

function renderPolinizadores() {
  const P = N4;
  drawPanel(P, "Polinizadores", "🐝");
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  rrect(P.x + 14, P.y + 26, P.w - 28, 24, 8);
  ctx.fill();
  texto(
    "Tocá a los insectos (🐝 🦋 🪲) o a las flores para polinizar",
    P.x + P.w / 2,
    P.y + 42,
    11.5,
    "#2b2b3d",
    "center",
    "800",
  );

  // Pradera de flores
  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  rrect(P.x + 14, P.y + 56, P.w - 28, 192, 14);
  ctx.fill();

  state.flowers.forEach((f, idx) => {
    ctx.fillStyle = "#6d451f";
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.estado === "cerrada") {
      emoji("🌱", f.x, f.y - 18, 28);
      addClickable({ x: f.x - 26, y: f.y - 42, w: 52, h: 50 }, () => {
        const freePol =
          state.pollinators.find((p) => p.target === null) || state.pollinators[0];
        assignPollinatorToFlower(freePol, idx);
      });
    } else {
      emoji(f.emoji, f.x, f.y - 22, 34);
      emoji("🍎", f.x + 15, f.y - 34, 20);
      addClickable({ x: f.x - 26, y: f.y - 44, w: 52, h: 52 }, () => {
        f.estado = "cerrada";
        f.timer = 0;
        state.frutas += 1;
        state.puntos += 5;
        playSound("pop");
        spawnParticles(f.x, f.y - 22, 6, ["🍎", "✨", f.emoji]);
        decir("🍎 ¡Cosechaste un fruto silvestre de la flor polinizada!");
        stats();
      });
    }
  });

  state.pollinators.forEach((p) => {
    if (p.target !== null && state.flowers[p.target]) {
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(state.flowers[p.target].x, state.flowers[p.target].y - 22);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const bobY = prefersReducedMotion ? 0 : Math.sin(state.time * 8 + p.angle) * 3;
    ctx.save();
    ctx.translate(p.x, p.y + bobY);
    ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    emoji(p.emoji, 0, 0, 30);
    ctx.restore();

    addClickable({ x: p.x - 26, y: p.y - 26, w: 52, h: 52 }, () => {
      assignPollinatorToFlower(p);
    });
  });

  ctx.fillStyle = "rgba(255,255,255,0.95)";
  rrect(P.x + 14, P.y + P.h - 34, P.w - 28, 24, 8);
  ctx.fill();
  texto(
    "🌺 Cada flor polinizada produce +1 🍎 Fruta y puede darte semillas 🌱",
    P.x + P.w / 2,
    P.y + P.h - 17,
    11.5,
    "#2b2b3d",
    "center",
    "800",
  );
}

const SEED_MENU = {
  w: 580,
  h: 430,
  x: (W - 580) / 2,
  y: (H - 430) / 2,
};
let activeSeedButtons = [];
let cancelSeedBtn = null;

function renderSeedMenu() {
  activeSeedButtons = [];
  cancelSeedBtn = null;
  if (state.selectingSeedFor === null) return;
  const isBottomRow = state.selectingSeedFor >= 6;

  const { x: menuX, y: menuY, w: menuW, h: menuH } = SEED_MENU;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = getPanelBg();
  rrect(menuX, menuY, menuW, menuH, 20);
  ctx.fill();
  ctx.strokeStyle = getPanelStroke();
  ctx.lineWidth = 4;
  ctx.stroke();

  texto(
    isBottomRow
      ? "¿Qué cereal o forraje querés plantar?"
      : "¿Qué fruta o verdura querés plantar?",
    W / 2, menuY + 42, W < 600 ? 19 : 22, getTextColor(), "center", "900",
  );
  const hc = isHighContrastMode();
  texto(
    isBottomRow
      ? "🌾 Para alimentar animales del corral y moler harina"
      : "🍎 Para hacer mermeladas, conservas y alimentar conejos",
    W / 2, menuY + 68, W < 600 ? 12 : 13,
    hc ? "#ffffff" : isLightTheme ? "#4a4a5a" : "#ccc", "center", "700",
  );

  const semillasFiltradas = CROPS.filter((crop) => {
    const isCerealType = crop.type === "cereal" || crop.type === "forraje";
    return isBottomRow === isCerealType;
  });

  const cols = semillasFiltradas.length <= 3 ? semillasFiltradas.length : 4;
  const btnW = W < 600 ? 105 : 122,
    btnH = W < 600 ? 100 : 104,
    gapX = W < 600 ? 10 : 14,
    gapY = W < 600 ? 14 : 16;
  const totalGridW = cols * btnW + (cols - 1) * gapX;
  const startX = menuX + (menuW - totalGridW) / 2;
  const startY = semillasFiltradas.length <= 3 ? menuY + 135 : menuY + 95;

  semillasFiltradas.forEach((crop, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const bx = startX + col * (btnW + gapX);
    const by = startY + row * (btnH + gapY);
    const count = state.seeds[crop.name] || 0;

    activeSeedButtons.push({ x: bx, y: by, w: btnW, h: btnH, crop });

    ctx.fillStyle = hc
      ? count > 0 ? "#111827" : "#1f2937"
      : count > 0
        ? isLightTheme ? "#e8f5e9" : "#3b4254"
        : isLightTheme ? "#f0f0f0" : "#252533";
    rrect(bx, by, btnW, btnH, 12);
    ctx.fill();
    ctx.strokeStyle = hc
      ? count > 0 ? "#ffe600" : "#94a3b8"
      : count > 0 ? "#7ec850" : "#555577";
    ctx.lineWidth = hc ? 3 : 2;
    ctx.stroke();

    emoji(crop.emoji, bx + btnW / 2, by + 28, 34);
    texto(
      crop.name, bx + btnW / 2, by + 58, 13,
      hc ? "#ffffff" : count > 0 ? getTextColor() : "#888", "center", "900",
    );

    const ts = Math.round(crop.time * 18);
    let typeEmoji =
      crop.type === "fruit" ? "🍎"
      : crop.type === "veggie" ? "🥕"
      : crop.type === "cereal" ? "🌾"
      : "🌿";
    texto(
      `⏱️ ${ts}s · ${typeEmoji}+${crop.yield}`,
      bx + btnW / 2, by + 76, 11,
      hc ? "#00f0ff" : count > 0 ? (isLightTheme ? "#2e7d32" : "#9be08a") : "#888",
      "center", "800",
    );
    texto(
      `Tenés: x${count}`,
      bx + btnW / 2, by + 94, 12,
      hc ? (count > 0 ? "#ffe600" : "#ff8080") : count > 0 ? (isLightTheme ? "#b8860b" : "#f0e68c") : "#ff6b6b",
      "center", "900",
    );
  });

  const cw = 150, ch = 38, cx = W / 2 - cw / 2, cy = menuY + menuH - 54;
  cancelSeedBtn = { x: cx, y: cy, w: cw, h: ch };
  ctx.fillStyle = "#e74c3c";
  rrect(cx, cy, cw, ch, 10);
  ctx.fill();
  texto("Cancelar ✖", W / 2, cy + 24, 14, "#fff", "center", "900");
}

const JIANG_SHENGLI = "Victoria Río";
let secretCornerClicks = 0;
let secretCornerRevealed = false;

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);

  ctx.setTransform(canvasScaleX, 0, 0, canvasScaleY, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "medium";

  if (isPlaying) {
    if (state.natureMode) {
      renderNature();
    } else if (state.workshopMode) {
      renderWorkshop();
    } else {
      clickableAreas.length = 0;
      stationButtons.length = 0;
      grass();
      renderCorral();
      renderHuerta();
      renderReciclaje();
      renderLumbricario();
      renderSeedMenu();
    }
    state.particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life);
      emoji(p.emoji, p.x, p.y, 26);
    });
    ctx.globalAlpha = 1;
    drawHints();
    if (window.KimunA11y2) window.KimunA11y2.drawKeyboardFocus(ctx);
    if (secretCornerRevealed) {
      ctx.save();
      ctx.font = "900 13px 'Outfit', sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      ctx.fillText("江胜利", W - 9, H - 5);
      ctx.fillStyle = "rgba(43, 29, 20, 0.78)";
      ctx.fillText("江胜利", W - 10, H - 6);
      ctx.restore();
    }
  }
  requestAnimationFrame(loop);
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    last = performance.now();
    resizeCanvas();
  }
});
window.addEventListener("resize", resizeCanvas);
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", resizeCanvas);
}
if (typeof ResizeObserver !== "undefined") {
  const ro = new ResizeObserver(() => resizeCanvas());
  ro.observe(canvas);
  if (canvas.parentElement) ro.observe(canvas.parentElement);
}
function posicion(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (W / r.width),
    y: (e.clientY - r.top) * (H / r.height),
  };
}
function inside(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function handleCanvasPointClick(x, y) {
  if (!isPlaying) return;
  if (!audioCtx) initAudio();
  if (x >= W - 44 && y >= H - 44) {
    secretCornerClicks++;
    if (secretCornerClicks >= 10) {
      secretCornerRevealed = true;
    }
  }
  if (state.natureMode || state.workshopMode) {
    handleWorkshopClick(x, y);
    if (window.KimunClassroom) window.KimunClassroom.recordCoopAction();
    return;
  }
  const wasSelectingSeed = state.selectingSeedFor !== null;
  let interacted = false;

  if (state.selectingSeedFor !== null) {
    if (cancelSeedBtn && inside(x, y, cancelSeedBtn)) {
      state.selectingSeedFor = null;
      playSound("pop");
      return;
    }
    let handled = false;
    for (const btn of activeSeedButtons) {
      if (inside(x, y, btn)) {
        handled = true;
        const p = state.plots[state.selectingSeedFor], crop = btn.crop;
        if (state.seeds[crop.name] > 0 && state.compost > 0) {
          resetKimunError("plantNoSeeds");
          resetKimunError("plantNoCompost");
          state.seeds[crop.name]--;
          state.compost--;
          state.progress.plantedCount++;
          p.crop = crop;
          p.estado = "creciendo";
          const usedRainMoisture = state.soilMoistureCharges > 0;
          if (usedRainMoisture) state.soilMoistureCharges--;
          p.growth = usedRainMoisture ? 0.25 : 0;
          p.agua = 1;
          const idx = state.selectingSeedFor;
          state.selectingSeedFor = null;
          const r = plotRect(idx);
          spawnParticles(r.x + r.w / 2, r.y + 35, 5, usedRainMoisture ? ["🌧️", "✨", "💧"] : ["✨", "💧"]);
          decir(
            usedRainMoisture
              ? `🌧️ ¡Plantaste ${p.crop.name} en tierra húmeda por la lluvia! Crece más rápido.`
              : `🌱 ¡Semilla de ${p.crop.name} plantada!`,
          );
          playSound("pop");
          stats();
          if (window.KimunClassroom) window.KimunClassroom.recordCoopAction();
        } else if (state.seeds[crop.name] <= 0) {
          showHint(btn.x + btn.w / 2, btn.y, `Sin semillas de ${crop.name} — comprá en la 🛒`);
          registerKimunError("plantNoSeeds");
        } else {
          showHint(btn.x + btn.w / 2, btn.y, "Te falta compost ♻️");
          registerKimunError("plantNoCompost");
          state.selectingSeedFor = null;
        }
        break;
      }
    }
    if (!handled && !inside(x, y, SEED_MENU)) {
      state.selectingSeedFor = null;
    }
    return;
  }

  if (inside(x, y, P3_lomb)) {
    markFarmZone("lombricompostera");
    // Primero verificamos botones clickeables dentro de la lombricompostera (ej: 🍃 Alimentar -1♻️)
    for (let i = clickableAreas.length - 1; i >= 0; i--) {
      if (inside(x, y, clickableAreas[i])) {
        clickableAreas[i].handler();
        if (window.KimunClassroom) window.KimunClassroom.recordCoopAction();
        return;
      }
    }
    if (state.wormsReady) {
      resetKimunError("wormNotReady");
      state.humus += 1;
      state.wormFood = 0;
      state.wormsReady = false;
      state.puntos += 20;
      if (window.KimunClassroom) window.KimunClassroom.onSoloFarmReward(15);
      unlockAchievement("closed_cycle");
      playSound("success");
      decir("🪱 ¡Juntaste Humus premium! +1 Humus.", "#8b5a2b");
      showEduFact("humus");
      spawnParticles(BOX_X + BOX_W / 2, BOX_Y + BOX_H / 2, 12, ["✨", "🪱", "🌟"]);
      stats();
      if (window.KimunClassroom) window.KimunClassroom.recordCoopAction();
    } else {
      showHint(
        x, y,
        state.wormFood < 100
          ? `Faltan orgánicos (${Math.round(state.wormFood)}%) · Tocá 🍃 Alimentar`
          : "Esperá a que las lombrices coman 🪱",
      );
      registerKimunError("wormNotReady");
    }
    return;
  }

  state.animals.forEach((a, i) => {
    const r = animalRect(i);
    if (!inside(x, y, r)) return;
    interacted = true;
    markFarmZone("corral");

    const qty = a.count || 1;
    const action = getAnimalNextAction(a);
    if (action === "poop") {
      a.hasPoop = false;
      state.progress.animalsCared++;
      unlockAchievement("first_compost");
      if (a.type === "conejo") {
        state.abonoConejo += qty;
        state.puntos += 8 * qty;
        spawnParticles(r.x + r.w - 30, r.y + r.h - 25, 7, ["🐰", "💩", "✨", "🌟"]);
        decir(
          `🐰 ¡Juntaste +${qty} Abono de conejo! Vale el doble para Humus (+60%) o Compost (+4♻️), o vendelo aparte en el Almacén.`,
          "#a5d6a7",
          6500,
        );
      } else {
        const gainedCompost = 2 * qty;
        const gainedWorm = Math.min(100, 35 * qty);
        state.compost += gainedCompost;
        state.puntos += 5 * qty;
        addWormFood(gainedWorm);
        spawnParticles(r.x + r.w - 30, r.y + r.h - 25, 6, ["♻️", "✨", "🌟"]);
        decir(`💩 ¡Limpiaste el establo! +${gainedCompost} Compost y +${gainedWorm}% para las lombrices.`);
      }
      playSound("pop");
      checkHappyAnimals();
      stats();
      advanceTutorial(3);
      return;
    }

    if (action === "food") {
      const isRabbit = a.type === "conejo";
      const foodKey = isRabbit ? "verduras" : "cereales";
      const foodName = isRabbit ? "verduras 🥕" : "cereales 🌾";
      const foodEmoji = isRabbit ? "🥕" : "🌾";

      if (state[foodKey] > 0) {
        resetKimunError("animalNoFood");
        state[foodKey]--;
        a.food = 100;
        a.poopTimer = 3;
        state.puntos += 5;
        state.progress.animalsCared++;
        spawnParticles(r.x + 45, r.y + 50, 6, [foodEmoji, "✨"]);
        decir(`¡${a.nombre} comió feliz! Le diste ${foodName}.`);
        playSound("feed");
        stats();
        advanceTutorial(3);
      } else {
        a.shake = 0.35;
        showHint(
          r.x + 45,
          r.y + 50,
          isRabbit
            ? "Te faltan verduras 🥕 (plantá arriba en la Huerta)"
            : `Te faltan cereales 🌾 para ${a.nombre} (plantá abajo en la Huerta)`,
        );
        registerKimunError("animalNoFood");
      }
    } else if (action === "water") {
      a.water = 100;
      state.progress.animalsCared++;
      spawnParticles(r.x + 45, r.y + 50, 4, ["💧", "✨"]);
      decir(`💧 ¡Le diste agua fresca a ${a.nombre}!`);
      playSound("water");
      if (state.guideMode) renderGuidePanel();
      advanceTutorial(3);
    } else if (action === "clean") {
      a.clean = 100;
      state.progress.animalsCared++;
      spawnParticles(r.x + 45, r.y + 50, 4, ["🧼", "✨"]);
      decir(`🧼 ¡Cepillaste a ${a.nombre}!`);
      playSound("pop");
      if (state.guideMode) renderGuidePanel();
      advanceTutorial(3);
    } else if (action === "egg") {
      a.wool = false;
      state.huevos = (state.huevos || 0) + qty;
      state.puntos += 15 * qty;
      state.progress.animalsCared++;
      a.woolTimer = 30;
      unlockAchievement("fresh_eggs");
      spawnParticles(r.x + 45, r.y + 50, 8, ["🥚", "✨", "🌟"]);
      decir(`🥚 ¡Juntaste ${qty} huevo${qty > 1 ? "s" : ""} fresco${qty > 1 ? "s" : ""}! +${qty} para el Almacén.`);
      playSound("success");
      stats();
      advanceTutorial(3);
    } else if (action === "shear") {
      a.wool = false;
      state.lana += qty;
      state.puntos += 15 * qty;
      state.progress.animalsCared++;
      a.woolTimer = 45;
      unlockAchievement("shearer");
      spawnParticles(r.x + 45, r.y + 50, 8, ["🧶", "✨", "🌟"]);
      decir(`🧶 ¡Esquilaste ${qty > 1 ? `tus ${qty} ${a.nombre}s` : `a ${a.nombre}`}! +${qty} Lana para el Telar.`);
      showEduFact("wool");
      playSound("success");
      stats();
      advanceTutorial(3);
    } else {
      state.puntos += qty;
      state.progress.animalsCared++;
      decir(`❤️ ¡${qty > 1 ? `Tus ${qty} ${a.nombre}s están súper felices` : `${a.nombre} está súper feliz`} con tus caricias!`);
      spawnParticles(r.x + 45, r.y + 50, 3, ["❤️"]);
      playSound("pop");
      if (state.guideMode) renderGuidePanel();
      advanceTutorial(3);
    }
    checkHappyAnimals();
  });

  state.plots.forEach((p, i) => {
    const r = plotRect(i);
    if (inside(x, y, r)) {
      interacted = true;
      markFarmZone("huerta");
      if (p.estado === "vacio") {
        if (state.compost > 0) state.selectingSeedFor = i;
        else {
          p.shake = 0.5;
          showHint(r.x + r.w / 2, r.y + r.h / 2, "Te falta compost ♻️ (limpiá 💩 o reciclá)");
          registerKimunError("plantNoCompost");
        }
      } else if (p.estado === "creciendo") {
        p.agua = 1;
        spawnParticles(r.x + r.w / 2, r.y + 40, 3, ["💧"]);
        decir("💧 ¡Parcela regada al 100%!");
        playSound("water");
      } else if (p.estado === "listo") {
        const harvestedCrop = p.crop;
        p.estado = "vacio";
        p.growth = 0;
        p.agua = 1;
        p.crop = null;
        const yld = harvestedCrop.yield;
        const isFruit = harvestedCrop.type === "fruit";
        const isCereal = harvestedCrop.type === "cereal" || harvestedCrop.type === "forraje";

        if (isFruit) {
          state.frutas += yld;
          if (state.progress.harvestByType) state.progress.harvestByType.frutas += 1;
        } else if (isCereal) {
          state.cereales += yld;
          if (state.progress.harvestByType) state.progress.harvestByType.cereales += 1;
        } else {
          state.verduras += yld;
          if (state.progress.harvestByType) state.progress.harvestByType.verduras += 1;
        }

        state.compost += 1;
        state.seeds[harvestedCrop.name] = (state.seeds[harvestedCrop.name] || 0) + 2;
        state.puntos += 5 * yld;
        state.progress.harvests++;
        if (state.progress.harvests >= 10) unlockAchievement("productive_garden");
        checkSeedSovereignty();

        // Restos orgánicos de la cosecha van a la bolsa de clasificación para el tacho Orgánico 🍃
        const organicScrap = BASURA_ORGANICA[Math.floor(Math.random() * BASURA_ORGANICA.length)];
        collectToTrashBag(organicScrap);

        spawnParticles(r.x + r.w / 2, r.y + 30, 8, [harvestedCrop.emoji, "✨", "🌱"]);
        let tipoTexto = isFruit ? "🍎 frutas" : isCereal ? "🌾 cereales" : "🥕 verduras";
        decir(
          `¡Cosechaste ${yld} ${harvestedCrop.emoji}! +${yld} ${tipoTexto}, +2 semillas y +1 resto orgánico 🍃 para reciclar.`,
        );
        showEduFact("sovereignty");
        playSound("success");
        stats();
      }
    }
  });

  if (state.trash) {
    BINS.forEach((b, i) => {
      const r = binRect(i);
      if (inside(x, y, r)) {
        interacted = true;
        markFarmZone("reciclaje");
        if (b.tipo === state.trash.tipo) {
          resetKimunError("binWrong");
          state.puntos += 10;
          state.compost += 1;
          if (window.KimunClassroom) window.KimunClassroom.onSoloFarmReward(4);
          state.nature.riverPurity = Math.min(100, state.nature.riverPurity + 4);
          if (state.nature.riverPurity >= 100) unlockAchievement("river_clean");
          state.progress.recycledCount++;
          state.progress.recycledTypes.add(b.tipo);
          unlockAchievement("recycler_novice");
          if (state.progress.recycledCount >= 10) unlockAchievement("recycler_expert");
          if (state.progress.recycledCount >= 25) unlockAchievement("complete_recycler");
          if (state.progress.recycledTypes.size >= 5) unlockAchievement("separator");
          if (b.tipo === "tecnologico") {
            unlockAchievement("tech_responsible");
            showEduFact("tech_recycle");
          }
          if (state.trash.tipo === "organico") {
            addWormFood(30);
            decir("✅ ¡Correcto! A la lombricompostera (+30%) y ayudás a cuidar el río 🌊.");
          } else {
            state.materialReciclado += 1;
            state.progress.materialsEarned++;
            if (state.progress.materialsEarned >= 10) unlockAchievement("recovered_material");
            if (Math.random() < 0.3) {
              const rc = CROPS[Math.floor(Math.random() * CROPS.length)];
              state.seeds[rc.name]++;
              checkSeedSovereignty();
              decir(`✅ ¡Correcto! +1 Material y semilla de ${rc.name} ${rc.emoji}`);
            } else decir("✅ ¡Correcto! +1 Material reciclado y río más limpio 🌊.");
          }
          spawnParticles(r.x + r.w / 2, r.y + 40, 8, ["✨", "⭐", "🌟"]);
          playSound("success");
          state.trash = null;
          state.trashTimer = 0.7;
          stats();
          advanceTutorial(4);
        } else {
          if (!state.binShake) state.binShake = [0, 0, 0, 0, 0];
          state.binShake[i] = 0.5;
          showHint(r.x + r.w / 2, r.y + r.h / 2, `Casi… el ${state.trash.icon} no va en ${b.nombre}`);
          registerKimunError("binWrong");
        }
      }
    });
  }

  if (!interacted) playSound("pop");
  if (interacted && !( !wasSelectingSeed && state.selectingSeedFor !== null )) {
    if (window.KimunClassroom) window.KimunClassroom.recordCoopAction();
  }
}

canvas.addEventListener("click", (e) => {
  const { x, y } = posicion(e);
  handleCanvasPointClick(x, y);
});

// Inicializamos la bolsa con 2 residuos inorgánicos para clasificar y ubicamos fauna y lombrices
collectToTrashBag(BASURA_INORGANICA[Math.floor(Math.random() * BASURA_INORGANICA.length)]);
collectToTrashBag(BASURA_INORGANICA[Math.floor(Math.random() * BASURA_INORGANICA.length)]);
state.nature.fauna.forEach((an) => {
  relocateFaunaAnimal(an);
  an.fade = 1;
});
state.worms.forEach((w) => {
  w.x = BOX_X + 16 + Math.random() * (BOX_W - 32);
  w.y = BOX_Y + 14 + Math.random() * (BOX_H - 28);
});
// Accesibilidad de modales: cierre al hacer clic en el fondo y con la tecla Escape (WCAG 2.1.1)
document.querySelectorAll(".modal-overlay").forEach((modal) => {
  modal.addEventListener("click", (event) => {
    if (event.target !== modal) return;
    if (modal.id === "kimun-modal") closeKimunModal();
    else modal.style.display = "none";
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  let closed = false;
  document.querySelectorAll(".modal-overlay").forEach((modal) => {
    if (modal.style.display === "flex") {
      if (modal.id === "kimun-modal") closeKimunModal();
      else modal.style.display = "none";
      closed = true;
    }
  });
  if (!closed && state.selectingSeedFor !== null) {
    state.selectingSeedFor = null;
    closed = true;
  }
  const bubble = document.getElementById("kimun-bubble");
  if (!closed && bubble && !bubble.hidden) {
    hideKimunBubble();
  }
});

stats();
updateMedalBadge();
resizeCanvas();
requestAnimationFrame(loop);
switchView("nature");
