/* ==========================================================================
   Kimün — Bloque C: Kit Docente
   1. Sesión con duración configurable (Sin tiempo / 20 / 40 / Libre + Extender)
   2. Selector de ritmo (Tranquilo / Normal / Ágil)
   3. Control de sonido de aula (Silencio fijo / Permitir activar / Activado)
   4. Pausa docente real (congela update(dt), mantiene render, silencia audio)
   5. Resumen del día (PDF vía window.print(), Copiar, .txt) + "¿Qué aprendimos hoy?"
   ========================================================================== */

(function () {
  "use strict";

  const config = {
    durationMode: "none", // "none" | "20" | "40" | "custom" | "stopwatch"
    customMinutes: 30,
    pace: "normal", // "calm" | "normal" | "brisk"
    soundPolicy: "locked_muted", // "locked_muted" | "allow" | "on"
    playMode: "full", // "full" | "nature" | "farm" | "workshop"
    coop: "solo", // "solo" | "duo"
  };

  const session = {
    started: false,
    paused: false,
    elapsedSec: 0,
    totalDurationSec: 0, // > 0 solo en 20 o 40 min
    timeUpTriggered: false,
    studentName: "",
    coopPlayers: ["Jugador 1", "Jugador 2"],
    coopDraftNames: ["", ""],
    coopIndex: 0,
    soloFarmTrashTimer: 6,
  };
  const MAX_COOP_PLAYERS = 6;

  function getGameState() {
    /* global state */
    return typeof state !== "undefined" ? state : null;
  }

  function getIsPlaying() {
    /* global isPlaying */
    return typeof isPlaying !== "undefined" ? Boolean(isPlaying) : false;
  }

  // Factores de ritmo (Tranquilo / Normal / Ágil) — no es dificultad competitiva, es ritmo de clase
  const PACE_PROFILES = {
    calm: {
      label: "Tranquilo",
      animalDrain: 0.5,
      cropGrow: 0.72,
      fishRepro: 1.4,
      riverDirt: 0.65,
      fireRate: 0.6,
    },
    normal: {
      label: "Normal",
      animalDrain: 1.0,
      cropGrow: 1.0,
      fishRepro: 1.0,
      riverDirt: 1.0,
      fireRate: 1.0,
    },
    brisk: {
      label: "Ágil",
      animalDrain: 1.5,
      cropGrow: 1.35,
      fishRepro: 0.9,
      riverDirt: 1.35,
      fireRate: 1.35,
    },
  };

  function getPaceProfile() {
    return PACE_PROFILES[config.pace] || PACE_PROFILES.normal;
  }

  const PLAY_MODE_LABELS = {
    full: "Interconectado",
    nature: "Solo Naturaleza",
    farm: "Solo Granja",
    workshop: "Solo Mercado",
  };

  function renderCoopPlayerFields() {
    const listEl = document.getElementById("class-coop-list");
    const addBtn = document.getElementById("btn-add-coop-player");
    const countHint = document.getElementById("coop-count-hint");
    if (!listEl) return;

    listEl.innerHTML = "";
    session.coopDraftNames.forEach((val, idx) => {
      const row = document.createElement("div");
      row.className = "class-coop-row";

      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "class-name-input";
      inp.id = `coop-p${idx + 1}-name`;
      inp.maxLength = 24;
      inp.value = val;
      const examples = ["Ana", "Tomás", "Sofía", "Mateo", "Valentina", "Lucas"];
      inp.placeholder = `Jugador ${idx + 1} (ej. ${examples[idx] || "Compañero"})`;
      inp.setAttribute("aria-label", `Nombre del jugador ${idx + 1}`);
      inp.addEventListener("input", () => {
        session.coopDraftNames[idx] = inp.value;
      });
      row.appendChild(inp);

      if (session.coopDraftNames.length > 2) {
        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "coop-remove-btn";
        rm.textContent = "✖";
        rm.title = `Quitar jugador ${idx + 1}`;
        rm.setAttribute("aria-label", `Quitar jugador ${idx + 1}`);
        rm.addEventListener("click", () => {
          session.coopDraftNames.splice(idx, 1);
          renderCoopPlayerFields();
          updateConfigSummaryHint();
        });
        row.appendChild(rm);
      }

      listEl.appendChild(row);
    });

    if (addBtn) {
      addBtn.disabled = session.coopDraftNames.length >= MAX_COOP_PLAYERS;
    }
    if (countHint) {
      countHint.textContent = `${session.coopDraftNames.length} de ${MAX_COOP_PLAYERS} jugadores`;
    }
  }

  function addCoopPlayerField() {
    if (session.coopDraftNames.length >= MAX_COOP_PLAYERS) return;
    session.coopDraftNames.push("");
    renderCoopPlayerFields();
    updateConfigSummaryHint();
    const lastInput = document.getElementById(
      `coop-p${session.coopDraftNames.length}-name`,
    );
    if (lastInput) lastInput.focus();
  }

  function getValidCustomMinutes() {
    const parsed = parseInt(config.customMinutes, 10);
    if (!Number.isFinite(parsed)) return 30;
    return Math.min(180, Math.max(5, parsed));
  }

  // ── 1. CONFIGURACIÓN PREVIA AL INICIO DE CLASE ──
  function setClassOption(group, value, btnEl) {
    if (group === "duration") {
      config.durationMode = value;
      const customBox = document.getElementById("class-custom-dur-box");
      if (customBox) {
        customBox.hidden = value !== "custom";
        if (value === "custom") {
          const minInput = document.getElementById("class-custom-minutes");
          if (minInput) minInput.focus();
        }
      }
    }
    else if (group === "pace") config.pace = value;
    else if (group === "sound") config.soundPolicy = value;
    else if (group === "playMode") config.playMode = value;
    else if (group === "coop") {
      config.coop = value;
      const namesBox = document.getElementById("class-coop-names");
      if (namesBox) {
        namesBox.hidden = value !== "duo";
        if (value === "duo") renderCoopPlayerFields();
      }
    }

    if (btnEl && btnEl.parentElement) {
      btnEl.parentElement.querySelectorAll(".class-pill").forEach((b) => {
        const active = b === btnEl;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
    }
    updateConfigSummaryHint();
  }

  function updateConfigSummaryHint() {
    const el = document.getElementById("class-config-summary-hint");
    if (!el) return;
    const durLabel =
      config.durationMode === "20"
        ? "20 min"
        : config.durationMode === "40"
          ? "40 min"
          : config.durationMode === "custom"
            ? `${getValidCustomMinutes()} min`
            : config.durationMode === "stopwatch"
              ? "Cronómetro"
              : "Sin reloj";
    const paceLabel = getPaceProfile().label;
    const modeLabel = PLAY_MODE_LABELS[config.playMode] || "Interconectado";
    const coopLabel =
      config.coop === "duo"
        ? ` · ${session.coopDraftNames.length} jugadores`
        : "";
    const soundLabel =
      config.soundPolicy === "locked_muted"
        ? "Silencio fijo"
        : config.soundPolicy === "on"
          ? "Sonido ON"
          : "Silencio editable";
    el.textContent = `${durLabel} · ${paceLabel} · ${modeLabel}${coopLabel} · ${soundLabel}`;
  }

  function isViewAllowed(view) {
    if (!session.started || config.playMode === "full") return true;
    return config.playMode === view;
  }

  function applyPlayModeUI() {
    document.querySelectorAll(".view-tab").forEach((tab) => {
      const allowed = isViewAllowed(tab.dataset.view);
      tab.classList.toggle("mode-hidden", !allowed);
    });
    const supplyBtn = document.getElementById("btn-solo-supply");
    if (supplyBtn) {
      supplyBtn.hidden = !(session.started && config.playMode === "workshop");
    }
  }

  function updateCoopChip() {
    const chip = document.getElementById("coop-turn-chip");
    const txt = document.getElementById("coop-turn-text");
    if (!chip || !txt) return;
    const active = session.started && config.coop === "duo";
    chip.hidden = !active;
    if (!active) return;
    const currentName = session.coopPlayers[session.coopIndex] || "Jugador 1";
    txt.textContent = `🤝 Turno de ${currentName}`;
    for (let k = 0; k < MAX_COOP_PLAYERS; k++) {
      chip.classList.toggle(`player-${k}`, session.coopIndex === k);
    }
  }

  function recordCoopAction() {
    if (!session.started || config.coop !== "duo" || session.paused) return;
    const count = Math.max(2, session.coopPlayers.length);
    session.coopIndex = (session.coopIndex + 1) % count;
    updateCoopChip();
    const nextName = session.coopPlayers[session.coopIndex];
    if (window.KimunA11y2) {
      window.KimunA11y2.announce(`Turno de ${nextName}.`, "polite");
    }
  }

  function passCoopTurn() {
    if (!session.started || config.coop !== "duo") return;
    recordCoopAction();
    if (typeof window.playSound === "function") window.playSound("pop");
  }

  function onSoloNatureClean() {
    if (!session.started || config.playMode !== "nature") return;
    const s = getGameState();
    if (!s) return;
    if (s.compost < 6) {
      s.compost += 1;
    }
  }

  function onSoloFarmReward(coins) {
    if (!session.started || config.playMode !== "farm") return;
    const s = getGameState();
    if (!s || !coins) return;
    s.monedas += coins;
  }

  function requestSoloMarketSupply() {
    if (!session.started || config.playMode !== "workshop") return;
    const s = getGameState();
    if (!s) return;
    s.lana += 2;
    s.frutas += 3;
    s.verduras += 3;
    s.cereales += 2;
    s.materialReciclado += 3;
    if (typeof window.playSound === "function") window.playSound("success");
    if (typeof window.decir === "function") {
      window.decir("📦 ¡Llegó un envío fresco desde la Granja con lana, cosechas y materiales!");
    }
    if (typeof window.stats === "function") window.stats();
    if (window.KimunA11y2) window.KimunA11y2.renderAccessibleBoard(true);
  }

  function applySoundPolicyUI() {
    const locked = session.started && config.soundPolicy === "locked_muted";
    const btnModal = document.getElementById("btn-sound");
    const btnFloat = document.getElementById("btn-floating-sound");
    if (btnModal) {
      btnModal.disabled = locked;
      if (locked) {
        btnModal.innerHTML = "<span>🔇</span> Sonido bloqueado (aula)";
      }
    }
    if (btnFloat) {
      btnFloat.disabled = locked;
      btnFloat.classList.toggle("sound-locked", locked);
      if (locked) {
        btnFloat.textContent = "🔇";
        btnFloat.title = "Sonido silenciado para toda la sesión de clase";
        btnFloat.setAttribute("aria-label", btnFloat.title);
      }
    }
  }

  function onSessionStart() {
    session.started = true;
    session.paused = false;
    session.elapsedSec = 0;
    session.timeUpTriggered = false;
    session.totalDurationSec =
      config.durationMode === "20"
        ? 20 * 60
        : config.durationMode === "40"
          ? 40 * 60
          : config.durationMode === "custom"
            ? getValidCustomMinutes() * 60
            : 0;

    // Aplicar política de sonido elegida antes de arrancar
    if (typeof window.setSoundMuted === "function") {
      if (config.soundPolicy === "on") {
        window.setSoundMuted(false);
      } else {
        window.setSoundMuted(true);
      }
    }
    applySoundPolicyUI();

    // Configurar turnos cooperativos (2 a 6 jugadores en 1 dispositivo)
    if (config.coop === "duo") {
      const players = session.coopDraftNames.map(
        (raw, idx) => (raw || "").trim() || `Jugador ${idx + 1}`,
      );
      session.coopPlayers = players.length >= 2 ? players : ["Jugador 1", "Jugador 2"];
      session.coopIndex = 0;
      const lastP = session.coopPlayers[session.coopPlayers.length - 1];
      const teamLabel =
        session.coopPlayers.length === 2
          ? `${session.coopPlayers[0]} y ${lastP} (equipo)`
          : `${session.coopPlayers.slice(0, -1).join(", ")} y ${lastP} (equipo)`;
      session.studentName = teamLabel;
      const repInput = document.getElementById("report-student-name");
      if (repInput && !repInput.value.trim()) repInput.value = teamLabel;
    }
    updateCoopChip();

    // Configurar modo escenario único vs interconectado
    applyPlayModeUI();
    const s = getGameState();
    if (config.playMode === "workshop" && s) {
      s.lana = Math.max(s.lana, 3);
      s.frutas = Math.max(s.frutas, 6);
      s.verduras = Math.max(s.verduras, 6);
      s.cereales = Math.max(s.cereales, 4);
      s.materialReciclado = Math.max(s.materialReciclado, 6);
      s.huevos = Math.max(s.huevos, 2);
      s.peces = Math.max(s.peces, 2);
      if (typeof window.stats === "function") window.stats();
    }
    if (config.playMode !== "full" && typeof window.switchView === "function") {
      window.switchView(config.playMode);
    }

    updateTimerChip();
  }

  function isSoundLocked() {
    return session.started && config.soundPolicy === "locked_muted";
  }

  // ── 2. RELOJ DE SESIÓN Y PAUSA DOCENTE REAL ──
  function formatClock(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updateTimerChip() {
    const chip = document.getElementById("session-timer-chip");
    if (!chip) return;
    if (!session.started || config.durationMode === "none") {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    if (session.totalDurationSec > 0) {
      const remaining = Math.max(0, session.totalDurationSec - session.elapsedSec);
      chip.textContent = `⏱️ ${formatClock(remaining)}`;
      chip.classList.toggle("warning", remaining <= 120);
      chip.title = `Tiempo restante: ${formatClock(remaining)}. Tocá para ver el Resumen del día.`;
      chip.setAttribute("aria-label", chip.title);
    } else {
      chip.textContent = `⏱️ ${formatClock(session.elapsedSec)}`;
      chip.classList.remove("warning");
      chip.title = `Tiempo jugado: ${formatClock(session.elapsedSec)}. Tocá para ver el Resumen del día.`;
      chip.setAttribute("aria-label", chip.title);
    }
  }

  function tick(dt) {
    if (!session.started || session.paused || !getIsPlaying()) return;
    session.elapsedSec += dt;
    updateTimerChip();

    // Auto-abastecimiento suave de residuos en modo Solo Granja para que Reciclaje siga activo
    if (config.playMode === "farm") {
      const s = getGameState();
      if (s && !s.trash && s.trashBag.length === 0) {
        session.soloFarmTrashTimer -= dt;
        if (session.soloFarmTrashTimer <= 0) {
          session.soloFarmTrashTimer = 7;
          /* global BASURA_INORGANICA */
          if (
            typeof BASURA_INORGANICA !== "undefined" &&
            typeof window.collectToTrashBag === "function" &&
            typeof window.nuevoResiduo === "function"
          ) {
            const pick =
              BASURA_INORGANICA[Math.floor(Math.random() * BASURA_INORGANICA.length)];
            window.collectToTrashBag(pick);
            window.nuevoResiduo();
          }
        }
      } else {
        session.soloFarmTrashTimer = 6;
      }
    }

    if (
      session.totalDurationSec > 0 &&
      !session.timeUpTriggered &&
      session.elapsedSec >= session.totalDurationSec
    ) {
      session.timeUpTriggered = true;
      openSessionReport(true);
    }
  }

  function isPaused() {
    return session.paused;
  }

  function setTeacherPause(shouldPause) {
    if (!getIsPlaying()) return;
    session.paused = Boolean(shouldPause);
    const overlay = document.getElementById("pause-overlay");
    const btn = document.getElementById("btn-floating-pause");

    if (overlay) {
      overlay.style.display = session.paused ? "flex" : "none";
    }
    if (btn) {
      btn.textContent = session.paused ? "▶️" : "⏸️";
      btn.classList.toggle("active", session.paused);
      btn.setAttribute("aria-pressed", String(session.paused));
      btn.title = session.paused
        ? "Reanudar juego (atajo P)"
        : "Pausa docente — congelar juego (atajo P)";
      btn.setAttribute("aria-label", btn.title);
    }

    if (session.paused) {
      if (window.KimunA11y) window.KimunA11y.stopSpeaking();
      if (window.KimunA11y2) {
        window.KimunA11y2.announce("Juego en pausa. El docente está hablando.", "assertive");
      }
    } else {
      if (window.KimunA11y2) {
        window.KimunA11y2.announce("Juego reanudado.", "polite");
      }
    }
  }

  function toggleTeacherPause() {
    setTeacherPause(!session.paused);
  }

  function extendSession(extraMinutes) {
    const addSec = (extraMinutes || 10) * 60;
    if (session.totalDurationSec > 0) {
      session.totalDurationSec = Math.max(session.totalDurationSec, session.elapsedSec) + addSec;
      session.timeUpTriggered = false;
    }
    closeSessionReport();
    updateTimerChip();
    if (typeof window.showToast === "function") {
      window.showToast(`⏱️ Sesión extendida +${extraMinutes || 10} minutos`);
    }
    if (window.KimunA11y2) {
      window.KimunA11y2.announce(`Sesión extendida ${extraMinutes || 10} minutos más.`, "polite");
    }
  }

  // ── 3. RESUMEN DEL DÍA + "¿QUÉ APRENDIMOS HOY?" ──
  function formatTodayDate() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return { display: `${dd}/${mm}/${yyyy}`, iso: `${yyyy}-${mm}-${dd}` };
  }

  function formatDurationLabel() {
    const mins = Math.max(1, Math.round(session.elapsedSec / 60));
    return mins === 1 ? "1 minuto" : `${mins} minutos`;
  }

  function buildReportData() {
    /* global ACHIEVEMENTS, PRODUCT_INFO */
    const s = getGameState();
    const dateInfo = formatTodayDate();
    const durationLabel = formatDurationLabel();
    const paceLabel = getPaceProfile().label;

    if (!s) {
      return {
        dateInfo,
        durationLabel,
        paceLabel,
        activities: ["Sesión iniciada en Kimün."],
        achievementsTotal: 0,
        achievementsMax: 52,
        achievementsByFamily: [],
        objectives: [],
        questions: [],
      };
    }

    const p = s.progress || {};
    const hBy = p.harvestByType || { frutas: 0, verduras: 0, cereales: 0 };
    const soldBy = p.soldByProduct || {};
    const discovered = Array.from(s.nature.speciesDiscovered || []);
    const maxPurity = Math.round(
      Math.max(s.nature.riverPurity || 0, p.maxRiverPurity || 0),
    );

    // 1. LO QUE HICISTE HOY
    const activities = [];
    if ((p.harvests || 0) > 0) {
      const sub = [];
      if (hBy.frutas) sub.push(`${hBy.frutas} frutas`);
      if (hBy.verduras) sub.push(`${hBy.verduras} verduras`);
      if (hBy.cereales) sub.push(`${hBy.cereales} cereales`);
      activities.push(
        `Cosechaste ${p.harvests} ${p.harvests === 1 ? "cultivo" : "cultivos"}` +
          (sub.length ? ` (${sub.join(", ")})` : ""),
      );
    }
    if ((p.recycledCount || 0) > 0) {
      activities.push(
        `Clasificaste ${p.recycledCount} ${p.recycledCount === 1 ? "residuo" : "residuos"} correctamente`,
      );
    }
    if (discovered.length > 0) {
      activities.push(
        `Descubriste ${discovered.length} ${discovered.length === 1 ? "ficha" : "fichas"} de fauna (${discovered.join(", ")})`,
      );
    }
    if ((s.productosVendidos || 0) > 0) {
      const soldParts = Object.entries(soldBy)
        .filter(([, count]) => count > 0)
        .map(([key, count]) => {
          const label =
            typeof PRODUCT_INFO !== "undefined" && PRODUCT_INFO[key]
              ? PRODUCT_INFO[key].label.toLowerCase()
              : key;
          return `${count} ${label}`;
        });
      activities.push(
        `Vendiste ${s.productosVendidos} ${s.productosVendidos === 1 ? "producto" : "productos"}` +
          (soldParts.length ? ` (${soldParts.join(", ")})` : ""),
      );
    }
    if ((p.animalsCared || 0) > 0) {
      activities.push(`Cuidaste animales: ${p.animalsCared} acciones`);
    }
    if ((p.pollinated || 0) > 0) {
      activities.push(
        `Polinizaste ${p.pollinated} ${p.pollinated === 1 ? "flor" : "flores"}`,
      );
    }
    if ((p.firesOut || 0) > 0) {
      activities.push(
        `Apagaste ${p.firesOut} ${p.firesOut === 1 ? "incendio" : "incendios"} en el bosque`,
      );
    }
    if ((p.riverCleaned || 0) > 0) {
      activities.push(
        `Limpiaste el río: ${p.riverCleaned} ${p.riverCleaned === 1 ? "residuo" : "residuos"}`,
      );
    }
    activities.push(`El río alcanzó ${maxPurity}% de pureza`);

    if (activities.length === 1) {
      activities.unshift("Exploraste los escenarios de Kimün.");
    }

    // 2. LOGROS DESBLOQUEADOS POR FAMILIA (las 6 familias reales de ACHIEVEMENTS)
    const familyNames = {
      naturaleza: "🌿 Naturaleza",
      fauna: "🐾 Fauna",
      granja: "🐑 Granja",
      reciclaje: "♻️ Reciclaje",
      circuito: "🏭 Mercado (Elaboración)",
      mercado: "🧺 Almacén y Gestión",
    };
    const grouped = {
      naturaleza: [],
      fauna: [],
      granja: [],
      reciclaje: [],
      circuito: [],
      mercado: [],
    };
    const achCatalog = typeof ACHIEVEMENTS !== "undefined" ? ACHIEVEMENTS : {};
    const totalMax = Object.keys(achCatalog).length || 52;

    (s.achievements || new Set()).forEach((id) => {
      const info = achCatalog[id];
      if (info && grouped[info.family]) {
        grouped[info.family].push(info.name);
      }
    });

    const achievementsByFamily = Object.entries(grouped)
      .filter(([, names]) => names.length > 0)
      .map(([fam, names]) => `${familyNames[fam]}: ${names.join(", ")}`);

    // 3. OBJETIVOS TRABAJADOS
    const objectives = [];
    if ((p.harvests || 0) > 0 || s.humus > 0 || (s.achievements && s.achievements.has("closed_cycle")) || (p.plantedCount || 0) > 0) {
      objectives.push("✅ Ciclo de nutrientes (estiércol → compost → humus → huerta)");
    }
    if ((p.recycledCount || 0) > 0 || (p.riverCleaned || 0) > 0) {
      const cats = p.recycledTypes ? p.recycledTypes.size : 0;
      objectives.push(
        cats >= 5
          ? "✅ Gestión de residuos en las 5 categorías"
          : "✅ Gestión de residuos y cuidado del ambiente",
      );
    }
    if ((p.animalsCared || 0) > 0) {
      objectives.push("✅ Bienestar animal y recursos renovables");
    }
    if (
      (s.productosVendidos || 0) > 0 ||
      (p.processedCount || 0) > 0 ||
      (p.wovenCount || 0) > 0 ||
      (p.craftsCount || 0) > 0
    ) {
      objectives.push("✅ Circuito productivo y valor agregado");
    }
    if ((p.pollinated || 0) > 0 || (p.firesOut || 0) > 0 || discovered.length > 0) {
      objectives.push("✅ Biodiversidad, polinizadores y cuidado de la fauna de San Luis");
    }
    if (objectives.length === 0) {
      objectives.push("✅ Exploración inicial del ecosistema agroecológico");
    }

    // 4. "¿QUÉ APRENDIMOS HOY?" — 2 a 3 preguntas guía de reflexión según lo jugado (sin puntaje)
    const candidateQuestions = [];
    if ((p.riverCleaned || 0) > 0) {
      candidateQuestions.push(
        `Limpiaste el río ${p.riverCleaned} ${p.riverCleaned === 1 ? "vez" : "veces"}. ¿Por qué pensás que el agua se ensuciaba de nuevo y cómo afecta eso a los peces del dique?`,
      );
    }
    if ((p.harvests || 0) > 0) {
      candidateQuestions.push(
        `Cosechaste ${p.harvests} ${p.harvests === 1 ? "cultivo" : "cultivos"}. ¿Por qué es importante guardar semillas de la propia cosecha para volver a sembrar?`,
      );
    }
    const freshSold = (soldBy.frutaFresca || 0) + (soldBy.verduraFresca || 0);
    const processedSold =
      (soldBy.mermelada || 0) + (soldBy.conserva || 0) + (soldBy.harina || 0) + (soldBy.tejido || 0);
    if (freshSold > 0 && processedSold > 0) {
      candidateQuestions.push(
        `Vendiste tanto materia prima fresca (${freshSold}) como productos elaborados (${processedSold}). ¿Qué diferencias notaste en las monedas ganadas entre vender fresco y transformar en mermelada o conserva?`,
      );
    } else if (freshSold > 0) {
      candidateQuestions.push(
        `Vendiste ${freshSold} ${freshSold === 1 ? "producto fresco" : "productos frescos"} en el Almacén. ¿Qué pasaría si juntaras 3 frutas o verduras para hacer mermelada o conserva antes de venderlas?`,
      );
    } else if ((s.productosVendidos || 0) > 0 || (p.wovenCount || 0) > 0 || (p.processedCount || 0) > 0) {
      candidateQuestions.push(
        `Transformaste y vendiste productos en el Mercado. ¿Cuál vale más: la fruta fresca o la mermelada, la lana cruda o el tejido? ¿Por qué?`,
      );
    }
    if ((p.firesOut || 0) > 0) {
      candidateQuestions.push(
        `Apagaste ${p.firesOut} ${p.firesOut === 1 ? "incendio" : "incendios"} en el bosque. ¿Qué necesita un árbol quemado para volver a crecer y de dónde sale ese abono?`,
      );
    }
    if ((p.recycledCount || 0) > 0) {
      candidateQuestions.push(
        `Clasificaste ${p.recycledCount} residuos. ¿Por qué las pilas y celulares van en un tacho aparte y no junto a los restos orgánicos?`,
      );
    }
    if ((p.animalsCared || 0) > 0) {
      candidateQuestions.push(
        `Cuidaste a los animales del corral (${p.animalsCared} acciones). ¿Cómo ayuda el estiércol del corral a que crezcan los alimentos de la huerta?`,
      );
    }
    if ((p.pollinated || 0) > 0) {
      candidateQuestions.push(
        `Polinizaste ${p.pollinated} ${p.pollinated === 1 ? "flor" : "flores"}. ¿Qué pasaría con nuestras frutas y semillas si no existieran los polinizadores?`,
      );
    }

    // Garantizar siempre al menos 2-3 preguntas ricas para conversar en clase
    const fallbackQuestions = [
      "¿Qué conexión encontraste entre el agua limpia de Naturaleza, la Granja y el Mercado?",
      "¿Qué diferencia hay entre el compost del corral y el humus que producen las lombrices?",
      "¿En qué te conviene invertir las monedas que ganás en el Almacén?",
    ];
    const questions = candidateQuestions.slice(0, 3);
    for (const q of fallbackQuestions) {
      if (questions.length >= 3) break;
      questions.push(q);
    }

    return {
      dateInfo,
      durationLabel,
      paceLabel,
      activities,
      achievementsTotal: s.achievements ? s.achievements.size : 0,
      achievementsMax: totalMax,
      achievementsByFamily,
      objectives,
      questions,
    };
  }

  function buildPlainTextReport() {
    const data = buildReportData();
    const inputEl = document.getElementById("report-student-name");
    const student = (inputEl ? inputEl.value : session.studentName || "").trim();

    const lines = [
      "🦉 KIMÜN — Resumen de la sesión",
      `Fecha: ${data.dateInfo.display}`,
      `Duración: ${data.durationLabel} (Ritmo: ${data.paceLabel})`,
    ];
    if (student) lines.push(`Alumno/a: ${student}`);
    lines.push("", "🌿 LO QUE HICISTE HOY");
    data.activities.forEach((a) => lines.push(`- ${a}`));

    lines.push("", `🏆 LOGROS DESBLOQUEADOS (${data.achievementsTotal} de ${data.achievementsMax})`);
    if (data.achievementsByFamily.length) {
      data.achievementsByFamily.forEach((g) => lines.push(`- ${g}`));
    } else {
      lines.push("- Todavía no se desbloquearon logros en esta sesión.");
    }

    lines.push("", "📚 OBJETIVOS TRABAJADOS");
    data.objectives.forEach((o) => lines.push(`- ${o}`));

    lines.push("", "💬 ¿QUÉ APRENDIMOS HOY? (Para conversar en clase)");
    data.questions.forEach((q, idx) => lines.push(`${idx + 1}. ${q}`));

    return lines.join("\n");
  }

  function renderReportModal(isTimeUp) {
    const data = buildReportData();
    const banner = document.getElementById("report-timeup-banner");
    const extendBtn = document.getElementById("btn-report-extend");
    const metaEl = document.getElementById("report-meta");
    const actList = document.getElementById("report-activities");
    const achTitle = document.getElementById("report-achievements-title");
    const achList = document.getElementById("report-achievements");
    const objList = document.getElementById("report-objectives");
    const qList = document.getElementById("report-questions");

    if (banner) banner.hidden = !isTimeUp;
    if (extendBtn) extendBtn.hidden = !(isTimeUp && session.totalDurationSec > 0);

    if (metaEl) {
      const modeLabel = PLAY_MODE_LABELS[config.playMode] || "Interconectado";
      metaEl.innerHTML =
        `<span>📅 Fecha: ${data.dateInfo.display}</span>` +
        `<span>⏱️ Duración: ${data.durationLabel}</span>` +
        `<span>🐢 Ritmo: ${data.paceLabel}</span>` +
        `<span>🗺️ Modo: ${modeLabel}</span>`;
    }

    const fillList = (ul, items) => {
      if (!ul) return;
      ul.innerHTML = "";
      items.forEach((txt) => {
        const li = document.createElement("li");
        li.textContent = txt;
        ul.appendChild(li);
      });
    };

    fillList(actList, data.activities);
    if (achTitle) {
      achTitle.textContent = `🏆 Logros desbloqueados (${data.achievementsTotal} de ${data.achievementsMax})`;
    }
    fillList(
      achList,
      data.achievementsByFamily.length
        ? data.achievementsByFamily
        : ["Todavía no se desbloquearon logros en esta sesión."],
    );
    fillList(objList, data.objectives);
    fillList(qList, data.questions);
  }

  function openSessionReport(isTimeUp) {
    // Cerrar otros modales abiertos (Ajustes, Medallas, Pausa) para que no se encimen
    ["access-modal", "medals-modal"].forEach((id) => {
      const m = document.getElementById(id);
      if (m) m.style.display = "none";
    });
    if (session.paused) setTeacherPause(false);

    renderReportModal(Boolean(isTimeUp));
    const modal = document.getElementById("report-modal");
    if (modal) modal.style.display = "flex";

    if (isTimeUp) {
      if (window.KimunA11y2) {
        window.KimunA11y2.announce(
          "Se cumplió el tiempo de la sesión. Se abrió el Resumen del día. Podés guardar en PDF, copiar, o extender 10 minutos.",
          "assertive",
        );
      }
      if (window.KimunA11y && window.KimunA11y.isVoiceEnabled()) {
        window.KimunA11y.speak(
          "Se cumplió el tiempo de la sesión. Ya podés ver el resumen de lo que hiciste hoy o extender diez minutos más.",
          { interrupt: true },
        );
      }
    }
  }

  function closeSessionReport() {
    const modal = document.getElementById("report-modal");
    if (modal) modal.style.display = "none";
  }

  function printSessionReport() {
    window.print();
  }

  function copySessionReport() {
    const txt = buildPlainTextReport();
    const done = () => {
      if (typeof window.showToast === "function") {
        window.showToast("📋 Resumen copiado al portapapeles");
      }
      if (window.KimunA11y2) window.KimunA11y2.announce("Resumen copiado al portapapeles.", "polite");
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(txt).then(done).catch(() => fallbackCopy(txt, done));
    } else {
      fallbackCopy(txt, done);
    }
  }

  function fallbackCopy(text, onDone) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      if (onDone) onDone();
    } catch (_) {}
    ta.remove();
  }

  function downloadSessionReportTxt() {
    const txt = buildPlainTextReport();
    const { iso } = formatTodayDate();
    const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kimun-resumen-${iso}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (typeof window.showToast === "function") {
      window.showToast("💾 Archivo de resumen descargado (.txt)");
    }
  }

  // ── 4. INICIALIZACIÓN Y ATAJO DE PAUSA (P) ──
  function init() {
    renderCoopPlayerFields();
    updateConfigSummaryHint();

    const customMinInput = document.getElementById("class-custom-minutes");
    if (customMinInput) {
      customMinInput.addEventListener("input", () => {
        config.customMinutes = customMinInput.value;
        updateConfigSummaryHint();
      });
      customMinInput.addEventListener("blur", () => {
        const clean = getValidCustomMinutes();
        config.customMinutes = clean;
        customMinInput.value = String(clean);
        updateConfigSummaryHint();
      });
    }

    const studentInput = document.getElementById("report-student-name");
    if (studentInput) {
      studentInput.addEventListener("input", () => {
        session.studentName = studentInput.value;
      });
    }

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
      if (!getIsPlaying()) return;

      if (event.key.toLowerCase() === "p") {
        // Si hay otro modal distinto de pausa abierto, no interferir
        if (!session.paused && typeof window.isAnyModalOpen === "function" && window.isAnyModalOpen()) {
          return;
        }
        event.preventDefault();
        toggleTeacherPause();
      } else if (event.key === "Escape" && session.paused) {
        setTeacherPause(false);
      }
    });
  }

  window.KimunClassroom = {
    init,
    setClassOption,
    onSessionStart,
    tick,
    isPaused,
    isSoundLocked,
    isViewAllowed,
    getPlayMode: () => config.playMode,
    getPaceProfile,
    onSoloNatureClean,
    onSoloFarmReward,
    requestSoloMarketSupply,
    recordCoopAction,
    passCoopTurn,
    toggleTeacherPause,
    setTeacherPause,
    openSessionReport,
    closeSessionReport,
    extendSession,
    printSessionReport,
    copySessionReport,
    downloadSessionReportTxt,
    buildPlainTextReport,
  };

  window.setClassOption = setClassOption;
  window.addCoopPlayerField = addCoopPlayerField;
  window.passCoopTurn = passCoopTurn;
  window.requestSoloMarketSupply = requestSoloMarketSupply;
  window.toggleTeacherPause = toggleTeacherPause;
  window.openSessionReport = (isTimeUp) => openSessionReport(Boolean(isTimeUp));
  window.closeSessionReport = closeSessionReport;
  window.extendSession = extendSession;
  window.printSessionReport = printSessionReport;
  window.copySessionReport = copySessionReport;
  window.downloadSessionReportTxt = downloadSessionReportTxt;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
