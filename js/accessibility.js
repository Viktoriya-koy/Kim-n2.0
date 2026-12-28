/* ==========================================================================
   Kimün — Módulo de Accesibilidad Visual (Fase 1)
   1. Lectura por voz en español offline (Web Speech API / speechSynthesis)
   2. Modo Alto Contraste (DOM + helpers para Canvas)
   3. Resumen hablado del estado actual del escenario
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    voice: "kimun_a11y_voice",
    rate: "kimun_a11y_rate",
    highContrast: "kimun_a11y_hc",
  };

  const speechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  let voiceEnabled = false;
  let voiceRateMode = "normal"; // "normal" | "slow"
  let highContrast = false;
  let selectedVoice = null;
  let isCurrentlySpeaking = false;
  let isSpeakingSummary = false;
  let lastHintSpokenText = "";
  let lastHintSpokenAt = 0;
  let lastTutorialSpokenStep = null;

  // Diccionario de nombres legibles para emojis que aportan información real
  // (los emojis siguen 100% intactos en pantalla; esto solo mejora lo hablado)
  const TRASH_EMOJI_NAMES = {
    "🍎": "un resto de manzana",
    "🍌": "una cáscara de banana",
    "🍞": "un resto de pan",
    "🍂": "hojas secas",
    "🥚": "una cáscara de huevo",
    "🍇": "un resto de uvas",
    "🥦": "un resto de brócoli",
    "📰": "un diario",
    "📦": "una caja de cartón",
    "🗞️": "un periódico",
    "🗞": "un periódico",
    "📚": "libros viejos",
    "📄": "una hoja de papel",
    "✉️": "un sobre de papel",
    "✉": "un sobre de papel",
    "🧴": "una botella de plástico",
    "🥤": "un vaso de plástico",
    "🛍️": "una bolsa de plástico",
    "🛍": "una bolsa de plástico",
    "🪥": "un cepillo de dientes",
    "🥡": "un envase descartable",
    "🍾": "una botella de vidrio",
    "🫙": "un frasco de vidrio",
    "🥛": "un vaso de vidrio",
    "🍶": "una botella de vidrio",
    "🔋": "una pila",
    "💡": "un foco",
    "📱": "un celular viejo",
    "🔌": "un cable eléctrico",
    "⌨️": "un teclado",
    "⌨": "un teclado",
    "💾": "un disquete",
    "🖨️": "una impresora",
    "🖨": "una impresora",
    "🖱️": "un mouse",
    "🖱": "un mouse",
    "💻": "una computadora",
  };

  const UNIT_EMOJI_MAP = {
    "🪙": "monedas",
    "♻️": "compost",
    "♻": "compost",
    "🪱": "humus",
    "🐟": "peces",
    "🍎": "frutas",
    "🥕": "verduras",
    "🌾": "cereales",
    "🧶": "lana",
    "🧵": "hilos",
    "🧣": "tejidos",
    "🥚": "huevos",
    "🍯": "mermeladas",
    "🥫": "conservas",
    "🥖": "harina",
    "🎨": "manualidades",
    "📦": "materiales reciclados",
    "🌱": "semillas",
    "🐰": "abono de conejo",
    "🛒": "tienda",
    "💩": "estiércol",
  };

  function getTrashReadableName(icon) {
    if (!icon) return "residuo";
    return TRASH_EMOJI_NAMES[icon] || TRASH_EMOJI_NAMES[icon.replace(/\uFE0F/g, "")] || "residuo";
  }

  // Genera una copia hablada limpia sin alterar el texto visual con emojis
  function formatTextForSpeech(raw) {
    if (!raw || typeof raw !== "string") return "";
    let text = raw;

    // 1. Caso de Reciclaje: "el <emoji> no va en ..." -> "el residuo <nombre> no va en ..."
    text = text.replace(
      /\bel\s+([^\sA-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+)\s+(no va en)\b/gi,
      (_, em, rest) => {
        const name = getTrashReadableName(em.trim());
        return `${name} ${rest}`;
      },
    );

    // 2. Cantidades seguidas directamente por emoji sin palabra (ej: "+25🪙", "+4♻️", "+1 🐟")
    text = text.replace(
      /([+-]?\d+)\s*([^\sA-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9.,;:!?()[\]{}%]+)/g,
      (match, num, em) => {
        const key = em.trim();
        if (!key) return num;
        const unit = UNIT_EMOJI_MAP[key] || UNIT_EMOJI_MAP[key.replace(/\uFE0F/g, "")];
        if (unit) {
          return `${num} ${unit}`;
        }
        return num;
      },
    );

    // 3. Frases con emoji significativo al final ("comprá en la 🛒", "limpiá 💩")
    text = text.replace(/\ben la\s+🛒/gi, "en la tienda");
    text = text.replace(/\blimpiá\s+💩/gi, "limpiá el estiércol");

    // 4. Normalización de símbolos matemáticos / flechas / separadores
    text = text
      .replace(/☀️\s*→\s*☁️\s*→\s*🌧️/g, "sol, nube y lluvia")
      .replace(/→/g, " pasa a ")
      .replace(/·/g, ". ")
      .replace(/•/g, ". ")
      .replace(/[×x](\d+)/gi, " por $1")
      .replace(/\+(\d+)/g, "más $1")
      .replace(/(\d+)\s*\/\s*(\d+)/g, "$1 de $2")
      .replace(/\n+/g, ". ");

    // 5. Quitar emojis redundantes (que ya acompañan su palabra escrita)
    try {
      text = text.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "");
    } catch (_) {
      // Fallback para motores sin soporte de Unicode property escapes
      text = text.replace(
        /[\u2600-\u27BF\uD83C-\uDBFF\uDC00-\uDFFF\uFE0F\u200D]/g,
        "",
      );
    }

    // 6. Limpiar puntuación y espacios sobrantes
    text = text
      .replace(/[()]/g, " ")
      .replace(/\s+([.,;:!?])/g, "$1")
      .replace(/([.,;:!?]){2,}/g, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();

    return text;
  }

  // ── SELECCIÓN DE VOZ OFFLINE EN ESPAÑOL ──
  function selectSpanishVoice() {
    if (!speechSupported) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return selectedVoice;

    const esVoices = voices.filter(
      (v) => v.lang && v.lang.toLowerCase().startsWith("es"),
    );
    if (!esVoices.length) {
      selectedVoice = null;
      updateVoiceStatusLabel(voices.length);
      return null;
    }

    const scoreVoice = (v) => {
      const lang = (v.lang || "").toLowerCase();
      let score = 0;
      if (v.localService) score += 100; // Prioriza voces offline instaladas en el dispositivo
      if (lang.startsWith("es-ar")) score += 50;
      else if (
        lang.startsWith("es-419") ||
        lang.startsWith("es-uy") ||
        lang.startsWith("es-cl") ||
        lang.startsWith("es-mx") ||
        lang.startsWith("es-co") ||
        lang.startsWith("es-us")
      ) {
        score += 35;
      } else if (lang.startsWith("es-es")) {
        score += 25;
      } else {
        score += 15;
      }
      // Preferir voces naturales comunes de escritorio/móvil sobre voces muy robóticas
      if (/elena|helena|sabina|laura|paul|pablo|monica|jorge|diego|google español|es-ar|es-us/i.test(v.name)) {
        score += 5;
      }
      return score;
    };

    esVoices.sort((a, b) => scoreVoice(b) - scoreVoice(a));
    selectedVoice = esVoices[0];
    updateVoiceStatusLabel(voices.length);
    return selectedVoice;
  }

  function updateVoiceStatusLabel(totalVoicesCount) {
    const el = document.getElementById("acc-voice-status");
    if (!el) return;
    if (!speechSupported) {
      el.textContent =
        "Tu navegador no dispone de lectura por voz (speechSynthesis).";
      return;
    }
    if (selectedVoice) {
      const mode = selectedVoice.localService ? "offline" : "del sistema";
      el.textContent = `Voz en español lista (${mode}): ${selectedVoice.name} (${selectedVoice.lang}). Atajos: V para voz, R para resumen hablado.`;
    } else if (totalVoicesCount > 0) {
      el.textContent =
        "No se detectó una voz en español instalada; se usará la voz predeterminada del navegador en idioma español (es-AR).";
    } else {
      el.textContent =
        "Cargando voces del dispositivo en español… Atajos: V para voz, R para resumen hablado.";
    }
  }

  function updateSpeakingIndicators(active) {
    isCurrentlySpeaking = active;
    const floatingVoice = document.getElementById("btn-floating-voice");
    if (floatingVoice) {
      floatingVoice.classList.toggle("is-speaking", active);
    }
  }

  function stopSpeaking() {
    if (!speechSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch (_) {}
    isSpeakingSummary = false;
    updateSpeakingIndicators(false);
  }

  function speak(rawText, options) {
    if (!speechSupported) return false;
    const opts = options || {};
    if (!voiceEnabled && !opts.force) return false;

    const cleanText = formatTextForSpeech(rawText);
    if (!cleanText) return false;

    if (opts.dedupeKey && opts.minIntervalMs) {
      const now = Date.now();
      if (
        opts.dedupeKey === lastHintSpokenText &&
        now - lastHintSpokenAt < opts.minIntervalMs
      ) {
        return false;
      }
      lastHintSpokenText = opts.dedupeKey;
      lastHintSpokenAt = now;
    }

    if (!selectedVoice) selectSpanishVoice();

    try {
      if (opts.interrupt !== false) {
        window.speechSynthesis.cancel();
      } else if (window.speechSynthesis.pending) {
        // Evita acumulación infinita de avisos en cola
        window.speechSynthesis.cancel();
      }
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new window.SpeechSynthesisUtterance(cleanText);
      utterance.lang = selectedVoice ? selectedVoice.lang : "es-AR";
      if (selectedVoice) utterance.voice = selectedVoice;
      utterance.rate = voiceRateMode === "slow" ? 0.84 : 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      const summaryFlag = Boolean(opts.isSummary);
      utterance.onstart = () => {
        isSpeakingSummary = summaryFlag;
        updateSpeakingIndicators(true);
      };
      utterance.onend = () => {
        isSpeakingSummary = false;
        updateSpeakingIndicators(false);
      };
      utterance.onerror = () => {
        isSpeakingSummary = false;
        updateSpeakingIndicators(false);
      };

      window.speechSynthesis.speak(utterance);
      return true;
    } catch (_) {
      isSpeakingSummary = false;
      updateSpeakingIndicators(false);
      return false;
    }
  }

  // ── CONTROLES DE VOZ ──
  function syncVoiceButtons() {
    const modalBtn = document.getElementById("btn-voice");
    const floatingVoice = document.getElementById("btn-floating-voice");
    const rateBtn = document.getElementById("btn-voice-rate");

    if (modalBtn) {
      modalBtn.innerHTML = voiceEnabled
        ? "<span>🗣️</span> Voz en español: ON"
        : "<span>🔇</span> Voz en español: OFF";
      modalBtn.classList.toggle("active", voiceEnabled);
      modalBtn.setAttribute("aria-pressed", String(voiceEnabled));
      modalBtn.disabled = !speechSupported;
    }
    if (floatingVoice) {
      floatingVoice.classList.toggle("active", voiceEnabled);
      floatingVoice.setAttribute("aria-pressed", String(voiceEnabled));
      floatingVoice.title = voiceEnabled
        ? "Desactivar lectura por voz en español (atajo V)"
        : "Activar lectura por voz en español (atajo V)";
      floatingVoice.setAttribute(
        "aria-label",
        voiceEnabled
          ? "Desactivar lectura por voz en español"
          : "Activar lectura por voz en español",
      );
      floatingVoice.disabled = !speechSupported;
    }
    if (rateBtn) {
      rateBtn.innerHTML =
        voiceRateMode === "slow"
          ? "<span>🐢</span> Velocidad voz: Lenta"
          : "<span>🎙️</span> Velocidad voz: Normal";
      rateBtn.classList.toggle("active", voiceRateMode === "slow");
      rateBtn.disabled = !speechSupported;
    }
  }

  function toggleVoice(forceVal, silent) {
    if (!speechSupported) {
      if (typeof window.showToast === "function") {
        window.showToast("⚠️ Este navegador no soporta lectura por voz offline.");
      }
      return;
    }
    voiceEnabled = typeof forceVal === "boolean" ? forceVal : !voiceEnabled;
    try {
      localStorage.setItem(STORAGE_KEYS.voice, voiceEnabled ? "1" : "0");
    } catch (_) {}
    syncVoiceButtons();

    if (typeof window.playSound === "function") window.playSound("pop");

    if (voiceEnabled) {
      if (!silent) {
        speak(
          "Lectura por voz en español activada. Podés tocar la tecla R o preguntarle a Kimün en cualquier momento para escuchar el resumen del lugar.",
          { force: true, interrupt: true },
        );
      }
    } else {
      stopSpeaking();
    }
  }

  function toggleVoiceRate() {
    voiceRateMode = voiceRateMode === "normal" ? "slow" : "normal";
    try {
      localStorage.setItem(STORAGE_KEYS.rate, voiceRateMode);
    } catch (_) {}
    syncVoiceButtons();
    if (typeof window.playSound === "function") window.playSound("pop");
    speak(
      voiceRateMode === "slow"
        ? "Velocidad de voz lenta activada."
        : "Velocidad de voz normal activada.",
      { force: voiceEnabled, interrupt: true },
    );
  }

  // ── MODO ALTO CONTRASTE (DOM + CANVAS) ──
  function syncHighContrastUI() {
    document.body.classList.toggle("high-contrast", highContrast);

    const modalBtn = document.getElementById("btn-high-contrast");
    if (modalBtn) {
      modalBtn.innerHTML = highContrast
        ? "<span>🌓</span> Alto Contraste: ON"
        : "<span>🌓</span> Alto Contraste";
      modalBtn.classList.toggle("active", highContrast);
      modalBtn.setAttribute("aria-pressed", String(highContrast));
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      if (highContrast) {
        metaTheme.setAttribute("content", "#000000");
      } else {
        const light = document.body.classList.contains("light-theme");
        metaTheme.setAttribute("content", light ? "#dcecc9" : "#141c24");
      }
    }
  }

  function toggleHighContrast(forceVal, silent) {
    highContrast = typeof forceVal === "boolean" ? forceVal : !highContrast;
    if (highContrast && document.body.classList.contains("grayscale")) {
      document.body.classList.remove("grayscale");
      const grayBtn = document.getElementById("btn-grayscale");
      if (grayBtn) {
        grayBtn.classList.remove("active");
        grayBtn.setAttribute("aria-pressed", "false");
      }
    }
    try {
      localStorage.setItem(STORAGE_KEYS.highContrast, highContrast ? "1" : "0");
    } catch (_) {}
    syncHighContrastUI();

    const shopModal = document.getElementById("shop-modal");
    if (
      shopModal &&
      shopModal.style.display === "flex" &&
      typeof window.renderShop === "function"
    ) {
      window.renderShop();
    }

    if (typeof window.playSound === "function") window.playSound("pop");
    if (!silent) {
      const msg = highContrast
        ? "🌓 Modo Alto Contraste activado"
        : "🌓 Modo Alto Contraste desactivado";
      if (typeof window.showToast === "function") window.showToast(msg);
      if (voiceEnabled) speak(msg, { interrupt: true });
    }
  }

  function isHighContrast() {
    return highContrast;
  }

  // Helper de color de texto en canvas para evitar grises tenues en Alto Contraste
  // Preserva textos claros sobre fondos oscuros (tierra, madera, cielo) y oscurece grises sobre blanco
  function hexLuminance(hex) {
    const clean = hex.replace("#", "");
    const full =
      clean.length === 3
        ? clean
            .split("")
            .map((ch) => ch + ch)
            .join("")
        : clean;
    if (!/^[0-9a-f]{6}$/i.test(full)) return null;
    const r = parseInt(full.slice(0, 2), 16) / 255;
    const g = parseInt(full.slice(2, 4), 16) / 255;
    const b = parseInt(full.slice(4, 6), 16) / 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function resolveCanvasTextColor(color) {
    if (!highContrast) return color;
    const c = (color || "").toLowerCase().trim();
    if (
      c === "#fff" ||
      c === "#ffffff" ||
      c === "#ffe600" ||
      c === "#00f0ff" ||
      c === "#fef08a" ||
      c === "#fde047" ||
      c === "#facc15" ||
      c === "#ff8080" ||
      c === "#ff9999"
    ) {
      return c === "#fff" ? "#ffffff" : c;
    }
    // Rojos de alerta -> rojo fuerte de alto contraste sobre blanco
    if (c === "#e74c3c" || c === "#dc2626" || c === "#ef4444" || c === "#c62828" || c === "#ff6b6b" || c === "#b91c1c") {
      return "#b91c1c";
    }
    // Verdes -> verde oscuro de alto contraste sobre blanco
    if (c === "#2e7d32" || c === "#1b5e20" || c === "#15803d" || c === "#16a34a" || c === "#43a047") {
      return "#0a4d0a";
    }
    // Cualquier color claro original (pensado para leerse sobre fondo oscuro: tierra, madera, cielo) -> blanco puro
    if (c.startsWith("#")) {
      const lum = hexLuminance(c);
      if (lum !== null && lum >= 0.72) {
        return "#ffffff";
      }
    }
    // Cualquier texto oscuro o gris apagado -> negro puro para contraste 21:1 sobre panel blanco
    return "#000000";
  }

  // ── RESUMEN HABLADO DEL ESTADO ACTUAL ──
  function plural(n, singular, pluralWord) {
    return `${n} ${n === 1 ? singular : pluralWord}`;
  }

  function getGameState() {
    /* global state */
    return typeof state !== "undefined" ? state : null;
  }

  function getIsPlaying() {
    /* global isPlaying */
    return typeof isPlaying !== "undefined" ? Boolean(isPlaying) : false;
  }

  function getProductLabel(key) {
    /* global PRODUCT_INFO */
    if (typeof PRODUCT_INFO !== "undefined" && PRODUCT_INFO[key]) {
      return PRODUCT_INFO[key].label;
    }
    return key;
  }

  function buildStatusSummary() {
    const s = getGameState();
    if (!s) {
      return "Kimün está cargando.";
    }
    const playing = getIsPlaying();

    if (!playing) {
      return "Estás en la pantalla de bienvenida de Kimün y su Aventura Agroecológica. El juego tiene tres escenarios: Naturaleza, Granja y Mercado. Tocá Empezar a Jugar para comenzar.";
    }

    const parts = [];
    const view = s.currentView;

    if (view === "nature") {
      const n = s.nature;
      parts.push("Estás en Naturaleza.");

      if (n.isRaining) {
        parts.push(
          n.rainType === "clean"
            ? "Está lloviendo fuerte con lluvia limpia. Esperá a que baje la crecida antes de acercarte al río o al dique."
            : "Está cayendo lluvia sucia. Esperá a que escampe y luego limpiá el río y el bosque.",
        );
      } else {
        parts.push(`El ciclo del agua está al ${Math.round(n.cloudFill)} por ciento.`);
      }

      // Río
      const riverTrashCount = n.riverTrash.length;
      parts.push(
        `El río tiene ${Math.round(n.riverPurity)} por ciento de pureza` +
          (riverTrashCount > 0
            ? ` y hay ${plural(riverTrashCount, "residuo flotando", "residuos flotando")}.`
            : " y no tiene residuos flotando."),
      );

      // Dique
      const fishCount = n.fishes.length;
      parts.push(
        `En el dique hay ${plural(fishCount, "pez", "peces")} y ${Math.round(n.oxygen)} por ciento de oxígeno.` +
          (fishCount <= 3 ? " Cuidá el equilibrio: dejá al menos 3 peces." : ""),
      );

      // Bosque
      const fires = n.trees.filter((t) => t.estado === "fuego").length;
      const burned = n.trees.filter((t) => t.estado === "quemado").length;
      const forestTrash = n.forestTrash.length;
      if (fires > 0) {
        parts.push(
          `¡Atención! Hay ${plural(fires, "foco de incendio", "focos de incendio")} en el bosque para apagar rápido.`,
        );
      }
      if (burned > 0) {
        parts.push(
          `Hay ${plural(burned, "árbol quemado", "árboles quemados")} para replantar con compost o humus.`,
        );
      }
      if (forestTrash > 0) {
        parts.push(`En el bosque hay ${plural(forestTrash, "residuo", "residuos")} en el suelo.`);
      }
      if (fires === 0 && burned === 0 && forestTrash === 0) {
        parts.push("El bosque está sano y limpio.");
      }

      // Polinizadores
      const closedFlowers = s.flowers.filter((f) => f.estado === "cerrada").length;
      if (closedFlowers > 0) {
        parts.push(`Hay ${plural(closedFlowers, "flor cerrada", "flores cerradas")} listas para polinizar.`);
      }

      // Bolsa
      const bagCount =
        typeof window.getTrashBagCount === "function"
          ? window.getTrashBagCount()
          : s.trashBag.length;
      if (bagCount > 0) {
        parts.push(`Llevás ${plural(bagCount, "residuo", "residuos")} en tu bolsa de reciclaje.`);
      }
    } else if (view === "farm") {
      parts.push("Estás en la Granja.");

      // Corral
      const urgentAnimals = [];
      const readyProducts = [];
      s.animals.forEach((a) => {
        const needs = [];
        if (a.hasPoop) needs.push("limpieza de estiércol");
        if (a.food < 45) needs.push("comida");
        if (a.water < 45) needs.push("agua");
        if (a.clean < 45) needs.push("cepillado");
        if (needs.length > 0) {
          urgentAnimals.push(`${a.nombre} necesita ${needs.join(" y ")}`);
        } else if (a.wool) {
          readyProducts.push(
            a.type === "gallina"
              ? "la Gallina tiene huevos listos"
              : `${a.nombre} tiene lana para esquilar`,
          );
        }
      });

      if (urgentAnimals.length > 0) {
        parts.push(`En el corral: ${urgentAnimals.join("; ")}.`);
      } else if (readyProducts.length > 0) {
        parts.push(`En el corral los animales están bien, y ${readyProducts.join(", ")}.`);
      } else {
        parts.push("En el corral todos los animales están cuidados y felices.");
      }

      // Huerta
      const readyPlots = s.plots.filter((p) => p.estado === "listo").length;
      const growingPlots = s.plots.filter((p) => p.estado === "creciendo").length;
      const dryPlots = s.plots.filter((p) => p.estado === "creciendo" && p.agua < 0.35).length;
      const emptyPlots = s.plots.filter((p) => p.estado === "vacio").length;
      const huertaBits = [];
      if (readyPlots > 0) huertaBits.push(`${plural(readyPlots, "parcela lista", "parcelas listas")} para cosechar`);
      if (growingPlots > 0) {
        huertaBits.push(
          `${plural(growingPlots, "cultivo creciendo", "cultivos creciendo")}` +
            (dryPlots > 0 ? ` (${plural(dryPlots, "necesita", "necesitan")} agua)` : ""),
        );
      }
      if (emptyPlots > 0) huertaBits.push(`${plural(emptyPlots, "parcela vacía", "parcelas vacías")}`);
      parts.push(`En la huerta tenés ${huertaBits.join(", ")}.`);

      // Reciclaje
      if (s.trash) {
        const itemName = getTrashReadableName(s.trash.icon);
        const extraBag = s.trashBag.length;
        parts.push(
          `En Reciclaje te espera para clasificar: ${itemName}` +
            (extraBag === 1
              ? ", y queda 1 residuo más en la bolsa."
              : extraBag > 1
                ? `, y quedan ${extraBag} residuos más en la bolsa.`
                : "."),
        );
      } else if (s.trashBag.length > 0) {
        parts.push(`Tenés ${plural(s.trashBag.length, "residuo", "residuos")} en la bolsa para reciclar.`);
      } else {
        parts.push("Reciclaje está al día, sin residuos pendientes.");
      }

      // Lombricompostera
      if (s.wormsReady) {
        parts.push("En la lombricompostera ya tenés Humus listo para juntar.");
      } else {
        parts.push(`La lombricompostera va al ${Math.round(s.wormFood)} por ciento.`);
      }

      // Recursos rápidos
      const totalSeeds = Object.values(s.seeds).reduce((acc, v) => acc + (v || 0), 0);
      parts.push(
        `Tenés ${s.compost} de compost, ${s.humus} de humus` +
          (s.abonoConejo > 0 ? `, ${s.abonoConejo} de abono de conejo` : "") +
          ` y ${plural(totalSeeds, "semilla", "semillas")} guardadas.`,
      );
    } else {
      // Mercado (workshop)
      const rankName = typeof window.getRank === "function" ? window.getRank().name : "Aprendiz";
      parts.push(
        `Estás en el Mercado. Tenés ${plural(s.monedas, "moneda", "monedas")} y tu rango es ${rankName}.`,
      );

      // Clientes en el Almacén
      const activeCustomers = (s.mercado.customers || []).filter(
        (c) => c.state === "waiting" || c.state === "walking_in",
      );
      if (activeCustomers.length > 0) {
        const requests = activeCustomers.map((c) => getProductLabel(c.wants));
        parts.push(
          `En el Almacén hay ${plural(activeCustomers.length, "cliente esperando", "clientes esperando")} para comprar: ${requests.join(" y ")}.`,
        );
      } else {
        parts.push("En el Almacén todavía no hay clientes esperando.");
      }

      // Qué se puede elaborar ahora
      const craftables = [];
      if (s.telar.hilo >= 2) craftables.push("podés tejer un abrigo en el Telar");
      else if (s.lana >= 1) craftables.push(`tenés ${s.lana} de lana para hilar en el Telar`);
      if (s.frutas >= 3) craftables.push("podés hacer mermelada con tus frutas");
      if (s.verduras >= 3) craftables.push("podés hacer conserva con tus verduras");
      if (s.cereales >= 2) craftables.push("podés moler harina con tus cereales");
      if (s.materialReciclado >= 3) craftables.push("podés crear una manualidad en Reciclaje Creativo");

      if (craftables.length > 0) {
        parts.push(`Para elaborar: ${craftables.join(", ")}.`);
      }

      // Productos listos para vender (ordenados por rubro: frescos → elaborados → artesanías → abonos)
      const readyToSell = [];
      if (s.frutas > 0) readyToSell.push(plural(s.frutas, "fruta fresca", "frutas frescas"));
      if (s.verduras > 0) readyToSell.push(plural(s.verduras, "verdura fresca", "verduras frescas"));
      if (s.huevos > 0) readyToSell.push(plural(s.huevos, "huevo", "huevos"));
      if (s.peces > 0) readyToSell.push(plural(s.peces, "pez", "peces"));
      if (s.conservas.mermelada > 0) readyToSell.push(plural(s.conservas.mermelada, "mermelada", "mermeladas"));
      if (s.conservas.conserva > 0) readyToSell.push(plural(s.conservas.conserva, "conserva", "conservas"));
      if (s.harina > 0) readyToSell.push(`${s.harina} de harina`);
      if (s.creativo.manualidad > 0) readyToSell.push(plural(s.creativo.manualidad, "manualidad", "manualidades"));
      if (s.telar.tejido > 0) readyToSell.push(plural(s.telar.tejido, "tejido", "tejidos"));
      if (s.humus > 0) readyToSell.push(`${s.humus} de humus`);
      if (s.abonoConejo > 0) readyToSell.push(`${s.abonoConejo} de abono de conejo`);

      if (readyToSell.length > 0) {
        parts.push(`Productos listos para vender: ${readyToSell.join(", ")}.`);
      } else {
        parts.push("Todavía no tenés productos en stock para vender.");
      }
    }

    // Sugerencia de Kimün al final
    if (typeof window.getKimunSuggestion === "function") {
      const sug = window.getKimunSuggestion();
      if (sug && sug.text) {
        const cleanSug = formatTextForSpeech(sug.text);
        if (cleanSug) {
          parts.push(`Sugerencia de Kimün: ${cleanSug}`);
        }
      }
    }

    return parts.join(" ");
  }

  function speakStatusSummary() {
    // Si ya está leyendo el resumen, volver a tocarlo detiene la lectura
    if (isCurrentlySpeaking && isSpeakingSummary) {
      stopSpeaking();
      return;
    }

    // Cerrar modal de Ajustes si se activó desde ahí
    const accModal = document.getElementById("access-modal");
    if (accModal && accModal.style.display === "flex") {
      accModal.style.display = "none";
    }

    const summary = buildStatusSummary();

    // Feedback visual paralelo (globo de Kimün si está jugando, o mensaje inferior)
    const playing = getIsPlaying();
    if (playing && typeof window.kimunSpeak === "function") {
      window.kimunSpeak("🗣️ " + summary, 14000, { skipAutoVoice: true });
    } else if (typeof window.decir === "function") {
      window.decir("🗣️ " + summary, "#ffe600", 10000, { skipAutoVoice: true });
    }

    if (speechSupported) {
      speak(summary, { force: true, interrupt: true, isSummary: true });
    } else if (typeof window.showToast === "function") {
      window.showToast("🗣️ Resumen mostrado en pantalla (voz no disponible en este navegador).");
    }
  }

  // ── GANCHOS DESDE script.js ──
  // Regla de lectura por voz: solo se leen textos que el chico necesita leer (ayuda, tutorial,
  // fichas, errores/hints, resumen y warnings/instrucciones marcados explícitamente con { speak: true }).
  // No se narran eventos visuales obvios (logros/toasts ni confirmaciones de acciones que ya se ven).
  function onSay(text, opts) {
    if (!voiceEnabled) return;
    if (!opts || opts.speak !== true || opts.skipAutoVoice) return;
    if (!getIsPlaying()) return;
    speak(text, { interrupt: true });
  }

  function onKimunSpeak(text, opts) {
    if (!voiceEnabled) return;
    if (opts && opts.skipAutoVoice) return;
    speak(`Kimün dice: ${text}`, { interrupt: true });
  }

  function onToast() {
    // Los toasts (ej. logros desbloqueados) se ven en pantalla; no se leen con speechSynthesis
    return;
  }

  function onHint(text) {
    if (!voiceEnabled) return;
    if (!getIsPlaying()) return;
    speak(text, {
      interrupt: true,
      dedupeKey: text,
      minIntervalMs: 2200,
    });
  }

  function onTutorialStep(cfg) {
    if (!cfg) {
      lastTutorialSpokenStep = null;
      return;
    }
    if (lastTutorialSpokenStep === cfg.step) return;
    lastTutorialSpokenStep = cfg.step;
    if (!voiceEnabled) return;
    speak(`Tutorial, paso ${cfg.step}. ${cfg.title}. ${cfg.text}`, {
      interrupt: true,
    });
  }

  function onKimunModal(text) {
    if (!voiceEnabled) return;
    speak(`Ayuda de Kimün: ${text}`, { interrupt: true });
  }

  function onFaunaModal(an) {
    if (!voiceEnabled || !an) return;
    const name = an.nombre || "Especie autóctona";
    const desc = an.dato || an.ficha || an.msg || "";
    const habitat = an.habitat || "";
    speak(`Ficha de fauna autóctona: ${name}. ${an.rol || ""}. ${desc} ${habitat}`, {
      interrupt: true,
    });
  }

  function reset() {
    voiceEnabled = false;
    voiceRateMode = "normal";
    highContrast = false;
    lastTutorialSpokenStep = null;
    stopSpeaking();
    try {
      localStorage.removeItem(STORAGE_KEYS.voice);
      localStorage.removeItem(STORAGE_KEYS.rate);
      localStorage.removeItem(STORAGE_KEYS.highContrast);
    } catch (_) {}
    syncVoiceButtons();
    syncHighContrastUI();
  }

  // ── INICIALIZACIÓN Y ATAJOS DE TECLADO (FASE 1) ──
  function init() {
    try {
      voiceEnabled = localStorage.getItem(STORAGE_KEYS.voice) === "1" && speechSupported;
      const savedRate = localStorage.getItem(STORAGE_KEYS.rate);
      if (savedRate === "slow" || savedRate === "normal") {
        voiceRateMode = savedRate;
      }
      highContrast = localStorage.getItem(STORAGE_KEYS.highContrast) === "1";
    } catch (_) {}

    if (speechSupported) {
      selectSpanishVoice();
      if ("onvoiceschanged" in window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = () => {
          selectSpanishVoice();
        };
      }
    } else {
      updateVoiceStatusLabel(0);
    }

    syncVoiceButtons();
    syncHighContrastUI();

    document.addEventListener("keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      const tag = (target && target.tagName) || "";
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (target && target.isContentEditable)
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "r") {
        // Leer o detener resumen hablado
        event.preventDefault();
        speakStatusSummary();
      } else if (key === "v") {
        // Alternar voz ON/OFF
        event.preventDefault();
        toggleVoice();
      } else if (event.key === "Escape" && isCurrentlySpeaking) {
        stopSpeaking();
      }
    });

    window.addEventListener("beforeunload", stopSpeaking);
    window.addEventListener("pagehide", stopSpeaking);
  }

  // Exponer API pública y helpers globales para botones onclick de index.html
  window.KimunA11y = {
    init,
    speak,
    stopSpeaking,
    toggleVoice,
    toggleVoiceRate,
    toggleHighContrast,
    isHighContrast,
    isVoiceEnabled: () => voiceEnabled,
    resolveCanvasTextColor,
    formatTextForSpeech,
    getTrashReadableName,
    buildStatusSummary,
    speakStatusSummary,
    onSay,
    onKimunSpeak,
    onToast,
    onHint,
    onTutorialStep,
    onKimunModal,
    onFaunaModal,
    reset,
    syncHighContrastUI,
  };

  window.toggleVoice = () => toggleVoice();
  window.toggleVoiceRate = () => toggleVoiceRate();
  window.toggleHighContrast = () => toggleHighContrast();
  window.speakStatusSummary = () => speakStatusSummary();
  window.stopKimunVoice = () => stopSpeaking();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
