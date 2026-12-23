/* ==========================================================================
   Kimün — Módulo de Accesibilidad Fase 2
   - Navegación por teclado completa sobre el tablero (Flechas, RePág/AvPág, Enter)
   - Modo Accesible con Tablero Semántico para NVDA / TalkBack / VoiceOver
   - Anuncios en vivo por aria-live del estado del juego (peces, fuego, cosechas, clientes)
   - Gestión accesible de Modales (focus trap + devolución de foco) y Tablists
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY_A11Y_MODE = "kimun_a11y_mode";

  let accessibleMode = false;
  let kbActive = false;
  let lastPointerDownAt = 0;
  let kbFocusIndex = 0;
  let kbLastView = null;
  let kbLastSeedMode = false;
  let lastBoardFingerprint = "";
  let boardSyncTimer = null;

  // Estado previo para detectar eventos vivos del juego y anunciarlos por aria-live
  const liveTracker = {
    initialized: false,
    fireCount: 0,
    isRaining: false,
    readyPlotIds: "",
    wormsReady: false,
    waitingCustomers: "",
    fishCount: 0,
  };

  // Gestión de foco en modales (#28, #30)
  let currentOpenModal = null;
  let lastTriggerElement = null;

  function getGameState() {
    /* global state */
    return typeof state !== "undefined" ? state : null;
  }

  function getIsPlaying() {
    /* global isPlaying */
    return typeof isPlaying !== "undefined" ? Boolean(isPlaying) : false;
  }

  function cleanSpeech(text) {
    if (window.KimunA11y && typeof window.KimunA11y.formatTextForSpeech === "function") {
      return window.KimunA11y.formatTextForSpeech(text);
    }
    return String(text || "").trim();
  }

  function trashName(icon) {
    if (window.KimunA11y && typeof window.KimunA11y.getTrashReadableName === "function") {
      return window.KimunA11y.getTrashReadableName(icon);
    }
    return "un residuo";
  }

  function getProductInfoSafe(key) {
    /* global PRODUCT_INFO */
    if (typeof PRODUCT_INFO !== "undefined" && PRODUCT_INFO[key]) {
      return PRODUCT_INFO[key];
    }
    return { label: key, emoji: "", basePrice: 0 };
  }

  // ── 1. REGIÓN ARIA-LIVE DEDICADA (NVDA / TalkBack / VoiceOver) ──
  let politeTimer = null;
  let assertiveTimer = null;
  function announce(text, priority) {
    const clean = cleanSpeech(text);
    if (!clean) return;
    const isAssertive = priority === "assertive";
    const el = document.getElementById(
      isAssertive ? "sr-live-assertive" : "sr-live-polite",
    );
    if (!el) return;
    const prevTimer = isAssertive ? assertiveTimer : politeTimer;
    clearTimeout(prevTimer);
    // Limpiar y re-asignar en el siguiente tick asegura que NVDA/VoiceOver anuncien mensajes repetidos
    el.textContent = "";
    const nextTimer = setTimeout(() => {
      el.textContent = clean;
    }, 35);
    if (isAssertive) assertiveTimer = nextTimer;
    else politeTimer = nextTimer;
  }

  function checkLiveGameEvents() {
    const s = getGameState();
    if (!s || !getIsPlaying()) return;

    const n = s.nature;
    const fireCount = n.trees.filter((t) => t.estado === "fuego").length;
    const readyPlots = s.plots
      .map((p, idx) => (p.estado === "listo" ? idx + 1 : null))
      .filter(Boolean);
    const readyPlotsKey = readyPlots.join(",");
    const waitingCustomers = (s.mercado.customers || [])
      .filter((c) => c.state === "waiting")
      .map((c) => getProductInfoSafe(c.wants).label);
    const waitingKey = waitingCustomers.join(",");

    if (!liveTracker.initialized) {
      liveTracker.initialized = true;
      liveTracker.fireCount = fireCount;
      liveTracker.isRaining = n.isRaining;
      liveTracker.readyPlotIds = readyPlotsKey;
      liveTracker.wormsReady = s.wormsReady;
      liveTracker.waitingCustomers = waitingKey;
      liveTracker.fishCount = n.fishes.length;
      return;
    }

    if (s.currentView === "nature") {
      if (fireCount > liveTracker.fireCount) {
        announce(
          "Alerta: apareció un foco de incendio en el Bosque. Apagalo rápido.",
          "assertive",
        );
      } else if (fireCount === 0 && liveTracker.fireCount > 0) {
        announce("El bosque quedó sin incendios.", "polite");
      }
      if (n.isRaining && !liveTracker.isRaining) {
        announce(
          n.rainType === "clean"
            ? "Comenzó lluvia limpia en Naturaleza. Esperá a que baje la crecida."
            : "Comenzó lluvia sucia en Naturaleza. Esperá a que escampe.",
          "polite",
        );
      } else if (!n.isRaining && liveTracker.isRaining) {
        announce("Dejó de llover en Naturaleza. Ya podés volver al río y al dique.", "polite");
      }
    }

    if (s.currentView === "farm") {
      if (readyPlotsKey && readyPlotsKey !== liveTracker.readyPlotIds) {
        const prevSet = new Set(
          liveTracker.readyPlotIds ? liveTracker.readyPlotIds.split(",") : [],
        );
        const newlyReady = readyPlots.filter((num) => !prevSet.has(String(num)));
        if (newlyReady.length > 0) {
          announce(
            newlyReady.length === 1
              ? `Cosecha lista en la parcela ${newlyReady[0]}.`
              : `Cosechas listas en las parcelas ${newlyReady.join(" y ")}.`,
            "polite",
          );
        }
      }
      if (s.wormsReady && !liveTracker.wormsReady) {
        announce("Las lombrices terminaron. Ya podés juntar Humus en la lombricompostera.", "polite");
      }
    }

    if (s.currentView === "workshop") {
      if (waitingKey && waitingKey !== liveTracker.waitingCustomers) {
        announce(
          `Cliente esperando en el Almacén para comprar: ${waitingCustomers.join(" y ")}.`,
          "polite",
        );
      }
    }

    liveTracker.fireCount = fireCount;
    liveTracker.isRaining = n.isRaining;
    liveTracker.readyPlotIds = readyPlotsKey;
    liveTracker.wormsReady = s.wormsReady;
    liveTracker.waitingCustomers = waitingKey;
    liveTracker.fishCount = n.fishes.length;
  }

  // ── 2. MODALES ACCESIBLES (FOCUS TRAP + DEVOLUCIÓN DE FOCO) Y TABLISTS ──
  const FOCUSABLE_SELECTOR = [
    "button:not([disabled]):not([hidden])",
    "a[href]:not([hidden])",
    "input:not([disabled]):not([hidden])",
    "select:not([disabled]):not([hidden])",
    "textarea:not([disabled]):not([hidden])",
    '[tabindex]:not([tabindex="-1"]):not([hidden])',
  ].join(", ");

  function getFocusableIn(container) {
    if (!container) return [];
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
      (el) => el.offsetParent !== null || el.getClientRects().length > 0,
    );
  }

  function onModalOpened(modal) {
    if (currentOpenModal === modal) return;
    if (!currentOpenModal) {
      lastTriggerElement = document.activeElement;
    }
    currentOpenModal = modal;

    const focusables = getFocusableIn(modal);
    const target = focusables[0] || modal;
    if (!focusables.length && !modal.hasAttribute("tabindex")) {
      modal.setAttribute("tabindex", "-1");
    }
    setTimeout(() => {
      try {
        target.focus();
      } catch (_) {}
    }, 20);
  }

  function onModalClosed(modal) {
    if (currentOpenModal !== modal) return;
    currentOpenModal = null;
    const restoreEl = lastTriggerElement;
    lastTriggerElement = null;
    if (restoreEl && typeof restoreEl.focus === "function" && document.contains(restoreEl)) {
      setTimeout(() => {
        try {
          restoreEl.focus();
        } catch (_) {}
      }, 20);
    }
  }

  function initModalAccessibility() {
    const modals = Array.from(document.querySelectorAll(".modal-overlay"));
    modals.forEach((modal) => {
      const obs = new MutationObserver(() => {
        const open = modal.style.display === "flex";
        if (open) onModalOpened(modal);
        else onModalClosed(modal);
      });
      obs.observe(modal, { attributes: true, attributeFilter: ["style"] });
    });

    // Focus trap con Tab / Shift+Tab dentro del modal abierto (#28)
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Tab" || !currentOpenModal) return;
      if (currentOpenModal.style.display !== "flex") {
        currentOpenModal = null;
        return;
      }
      const focusables = getFocusableIn(currentOpenModal);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !currentOpenModal.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last || !currentOpenModal.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    });
  }

  function syncTablistSelection(tablist) {
    if (!tablist) return;
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    tabs.forEach((tab) => {
      const active = tab.classList.contains("active");
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function initTablistAccessibility() {
    const tablists = Array.from(document.querySelectorAll('[role="tablist"]'));
    tablists.forEach((list) => {
      syncTablistSelection(list);
      list.addEventListener("click", () => {
        setTimeout(() => syncTablistSelection(list), 0);
      });
      list.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
        if (!tabs.length) return;
        const idx = tabs.indexOf(document.activeElement);
        if (idx === -1) return;
        event.preventDefault();
        const dir = event.key === "ArrowRight" ? 1 : -1;
        const nextIdx = (idx + dir + tabs.length) % tabs.length;
        tabs[nextIdx].focus();
        tabs[nextIdx].click();
      });
    });
  }

  // ── 3. INVOCACIÓN UNIFICADA DE ACCIONES DEL JUEGO ──
  function triggerCanvasAt(x, y) {
    if (typeof window.handleCanvasPointClick === "function") {
      window.handleCanvasPointClick(x, y);
    }
  }

  function openFaunaDirectly(an) {
    const s = getGameState();
    if (!s || !an) return;
    if (s.nature && s.nature.speciesDiscovered) {
      const isNew = !s.nature.speciesDiscovered.has(an.nombre);
      s.nature.speciesDiscovered.add(an.nombre);
      if (isNew && typeof window.unlockAchievement === "function") {
        window.unlockAchievement("fauna_friend");
        if (s.nature.speciesDiscovered.size >= s.nature.fauna.length) {
          window.unlockAchievement("wildlife_explorer");
        }
      }
    }
    if (typeof window.openFaunaModal === "function") {
      window.openFaunaModal(an);
    }
    if (window.KimunClassroom) window.KimunClassroom.recordCoopAction();
  }

  function getAnimalActionLabel(a) {
    /* global getAnimalNextAction */
    const next = typeof getAnimalNextAction === "function" ? getAnimalNextAction(a) : "pet";
    if (next === "poop") {
      return a.type === "conejo" ? "Juntar abono de conejo" : "Limpiar estiércol (+Compost)";
    }
    if (next === "food") return a.type === "conejo" ? "Dar verduras" : "Dar cereales";
    if (next === "water") return "Dar agua fresca";
    if (next === "clean") return "Cepillar";
    if (next === "egg") return "Juntar huevos";
    if (next === "shear") return "Esquilar lana";
    return "Acariciar (feliz)";
  }

  // Calcula la coordenada del primer espacio libre en Procesados (Mermelada / Conserva / Molienda)
  function getProcesadosSlotPoint(rowIndex) {
    /* global W2 */
    const s = getGameState();
    if (!s || typeof W2 === "undefined") return null;
    const P = W2;
    const rowY = rowIndex === 0 ? P.y + 34 : rowIndex === 1 ? P.y + 106 : P.y + 178;
    const filled =
      rowIndex === 0
        ? s.conservas.mermeladaSlots
        : rowIndex === 1
          ? s.conservas.conservaSlots
          : s.conservas.harinaSlots || [false, false];
    const slotCount = rowIndex === 2 ? 2 : 3;
    const nextSlot = Math.max(0, filled.findIndex((v) => !v));
    const slotSize = 46;
    const slotGap = 14;
    const totalSlotsW = slotCount * slotSize + (slotCount - 1) * slotGap;
    const rightAreaCenter = P.x + 16 + 305;
    const firstSlotX = rightAreaCenter - totalSlotsW / 2 + slotSize / 2;
    const sx = firstSlotX + nextSlot * (slotSize + slotGap);
    const sy = rowY + 32;
    return { x: sx, y: sy };
  }

  // ── 4. TARGETS DE TECLADO SOBRE EL CANVAS (Flechas + Enter) ──
  function buildKeyboardTargets() {
    /* global N_SKY, N1, N2, N3, N4, P1, P2, P3_rec, P3_lomb, BOX_X, BOX_Y, BOX_W, BOX_H, W1, W2, W3, W4, BINS, activeSeedButtons, cancelSeedBtn, animalRect, plotRect, binRect, getInventory, SLOT_OFFSETS */
    const s = getGameState();
    if (!s) return [];
    const list = [];

    if (s.currentView === "nature") {
      const n = s.nature;
      if (typeof N_SKY !== "undefined") {
        list.push({
          id: "nat-sky",
          zone: "Ciclo del Agua",
          label: n.isRaining
            ? `Ciclo del Agua: lloviendo (${Math.ceil(n.rainTimer)}s)`
            : `Ciclo del Agua: nube al ${Math.round(n.cloudFill)}%`,
          x: N_SKY.x,
          y: N_SKY.y,
          w: N_SKY.w,
          h: N_SKY.h,
          activate: () => triggerCanvasAt(N_SKY.x + N_SKY.w / 2, N_SKY.y + N_SKY.h / 2),
        });
      }

      // Río: residuos flotando
      n.riverTrash.forEach((item, idx) => {
        const name = trashName(item.icon);
        list.push({
          id: `nat-river-${idx}`,
          zone: "El Río",
          label: `El Río: sacar ${name} del agua`,
          x: item.x - 24,
          y: item.y - 24,
          w: 48,
          h: 48,
          activate: () => triggerCanvasAt(item.x, item.y),
        });
      });

      // Dique: peces
      n.fishes.forEach((f, idx) => {
        list.push({
          id: `nat-fish-${idx}`,
          zone: "El Dique",
          label:
            n.fishes.length <= 3
              ? `El Dique: ${f.nombre || "Pez"} (quedan ${n.fishes.length}, dejar al menos 3)`
              : `El Dique: pescar ${f.nombre || "Pez"} (quedan ${n.fishes.length})`,
          x: f.x - 26,
          y: f.y - 22,
          w: 52,
          h: 44,
          activate: () => triggerCanvasAt(f.x, f.y),
        });
      });

      // Bosque: incendios primero, luego quemados, luego basura, luego fauna
      n.trees.forEach((t, idx) => {
        if (t.estado === "fuego") {
          list.push({
            id: `nat-fire-${idx}`,
            zone: "El Bosque",
            label: `El Bosque: ¡URGENTE! Apagar foco de incendio en árbol ${idx + 1}`,
            x: t.x - 38,
            y: t.y - 38,
            w: 76,
            h: 76,
            activate: () => triggerCanvasAt(t.x, t.y),
          });
        } else if (t.estado === "quemado") {
          list.push({
            id: `nat-burned-${idx}`,
            zone: "El Bosque",
            label: `El Bosque: replantar árbol quemado ${idx + 1} (usa 1 Compost o Humus)`,
            x: t.x - 40,
            y: t.y - 24,
            w: 80,
            h: 66,
            activate: () => triggerCanvasAt(t.x, t.y),
          });
        }
      });

      n.forestTrash.forEach((ft, idx) => {
        list.push({
          id: `nat-ftrash-${idx}`,
          zone: "El Bosque",
          label: `El Bosque: levantar ${trashName(ft.icon)} del suelo`,
          x: ft.x - 20,
          y: ft.y - 20,
          w: 40,
          h: 40,
          activate: () => triggerCanvasAt(ft.x, ft.y),
        });
      });

      n.fauna.forEach((an, idx) => {
        if (an.perched && (!n.trees[an.treeIdx] || n.trees[an.treeIdx].estado !== "sano")) {
          return;
        }
        list.push({
          id: `nat-fauna-${idx}`,
          zone: "El Bosque",
          label: `Fauna autóctona: ver ficha de ${an.nombre || "especie nativa"}`,
          x: an.x - 24,
          y: an.y - 24,
          w: 48,
          h: 48,
          activate: () => openFaunaDirectly(an),
        });
      });

      // Polinizadores y flores
      s.flowers.forEach((f, idx) => {
        list.push({
          id: `nat-flower-${idx}`,
          zone: "Polinizadores",
          label:
            f.estado === "cerrada"
              ? `Polinizadores: polinizar flor ${idx + 1}`
              : `Polinizadores: cosechar fruta de flor ${idx + 1}`,
          x: f.x - 26,
          y: f.y - 42,
          w: 52,
          h: 50,
          activate: () => triggerCanvasAt(f.x, f.y - 20),
        });
      });

      return list;
    }

    if (s.currentView === "farm") {
      // Si está abierto el selector de semillas, el teclado recorre SOLO las semillas y Cancelar
      if (s.selectingSeedFor !== null) {
        if (typeof activeSeedButtons !== "undefined" && activeSeedButtons.length) {
          activeSeedButtons.forEach((btn, idx) => {
            const cnt = s.seeds[btn.crop.name] || 0;
            list.push({
              id: `seed-btn-${idx}`,
              zone: "Elegir Semilla",
              label: `Plantar ${btn.crop.name} (tenés ${cnt})`,
              x: btn.x,
              y: btn.y,
              w: btn.w,
              h: btn.h,
              activate: () => triggerCanvasAt(btn.x + btn.w / 2, btn.y + btn.h / 2),
            });
          });
        }
        if (typeof cancelSeedBtn !== "undefined" && cancelSeedBtn) {
          list.push({
            id: "seed-cancel",
            zone: "Elegir Semilla",
            label: "Cancelar selección de semilla",
            x: cancelSeedBtn.x,
            y: cancelSeedBtn.y,
            w: cancelSeedBtn.w,
            h: cancelSeedBtn.h,
            activate: () =>
              triggerCanvasAt(
                cancelSeedBtn.x + cancelSeedBtn.w / 2,
                cancelSeedBtn.y + cancelSeedBtn.h / 2,
              ),
          });
        }
        return list;
      }

      // Corral: 4 animales
      s.animals.forEach((a, i) => {
        const r = typeof animalRect === "function" ? animalRect(i) : null;
        if (!r) return;
        list.push({
          id: `farm-animal-${i}`,
          zone: "Corral",
          label: `Corral · ${a.nombre} (x${a.count || 1}): ${getAnimalActionLabel(a)}`,
          x: r.x,
          y: r.y,
          w: r.w,
          h: r.h,
          activate: () => triggerCanvasAt(r.x + r.w / 2, r.y + r.h / 2),
        });
      });

      // Huerta: 12 parcelas
      s.plots.forEach((p, i) => {
        const r = typeof plotRect === "function" ? plotRect(i) : null;
        if (!r) return;
        const rowType = i < 6 ? "Frutas y Verduras" : "Cereales y Forraje";
        let desc = "Vacía · Plantar";
        if (p.estado === "creciendo" && p.crop) {
          desc = `${p.crop.name} creciendo (${Math.round(p.growth * 100)}%) · Regar`;
        } else if (p.estado === "listo" && p.crop) {
          desc = `${p.crop.name} lista · ¡Cosechar!`;
        }
        list.push({
          id: `farm-plot-${i}`,
          zone: "Huerta",
          label: `Huerta (${rowType}) · Parcela ${i + 1}: ${desc}`,
          x: r.x,
          y: r.y,
          w: r.w,
          h: r.h,
          activate: () => triggerCanvasAt(r.x + r.w / 2, r.y + r.h / 2),
        });
      });

      // Reciclaje: 5 tachos
      if (typeof BINS !== "undefined") {
        const currentTrashDesc = s.trash
          ? `clasificar ${trashName(s.trash.icon)} en`
          : "tacho";
        BINS.forEach((b, i) => {
          const r = typeof binRect === "function" ? binRect(i) : null;
          if (!r) return;
          list.push({
            id: `farm-bin-${i}`,
            zone: "Reciclaje",
            label: `Reciclaje: ${currentTrashDesc} ${b.nombre}`,
            x: r.x,
            y: r.y,
            w: r.w,
            h: r.h,
            activate: () => triggerCanvasAt(r.x + r.w / 2, r.y + r.h / 2),
          });
        });
      }

      // Lombricompostera: 3 botones + cajón
      if (typeof P3_lomb !== "undefined" && typeof BOX_X !== "undefined") {
        const cardX = P3_lomb.x + 12;
        const cardY = P3_lomb.y + 24;
        const cardCX = cardX + 86;
        const btnX = cardCX - 78;
        list.push({
          id: "farm-worm-compost",
          zone: "Lombricompostera",
          label: `Lombricompostera: alimentar con 1 Compost (+30%). Tenés ${s.compost} Compost`,
          x: btnX,
          y: cardY + 54,
          w: 156,
          h: 26,
          activate: () => triggerCanvasAt(cardCX, cardY + 67),
        });
        list.push({
          id: "farm-worm-rabbit",
          zone: "Lombricompostera",
          label: `Lombricompostera: usar Abono de conejo (+60% Humus). Tenés ${s.abonoConejo}`,
          x: btnX,
          y: cardY + 86,
          w: 75,
          h: 28,
          activate: () => triggerCanvasAt(btnX + 37, cardY + 100),
        });
        list.push({
          id: "farm-worm-rabbit-compost",
          zone: "Lombricompostera",
          label: `Lombricompostera: convertir Abono de conejo en +4 Compost. Tenés ${s.abonoConejo}`,
          x: btnX + 81,
          y: cardY + 86,
          w: 75,
          h: 28,
          activate: () => triggerCanvasAt(btnX + 118, cardY + 100),
        });
        list.push({
          id: "farm-worm-box",
          zone: "Lombricompostera",
          label: s.wormsReady
            ? "Lombricompostera: ¡Humus listo! Juntar +1 Humus"
            : `Lombricompostera: cajón al ${Math.round(s.wormFood)}%`,
          x: BOX_X,
          y: BOX_Y,
          w: BOX_W,
          h: BOX_H,
          activate: () => triggerCanvasAt(BOX_X + BOX_W / 2, BOX_Y + BOX_H / 2),
        });
      }

      return list;
    }

    // Mercado (workshop)
    if (typeof W1 !== "undefined") {
      const w1CX = W1.x + W1.w / 2;
      list.push({
        id: "mkt-telar-spin",
        zone: "Telar",
        label: `Telar: girar rueca (${Math.round(s.telar.spin / 20)} de 5). Lana disponible: ${s.lana}`,
        x: w1CX - 54,
        y: W1.y + 68,
        w: 108,
        h: 100,
        activate: () => triggerCanvasAt(w1CX, W1.y + 118),
      });
      list.push({
        id: "mkt-telar-weave",
        zone: "Telar",
        label: `Telar: tejer abrigo (necesita 2 hilos, tenés ${s.telar.hilo})`,
        x: w1CX - 125,
        y: W1.y + W1.h - 54,
        w: 250,
        h: 40,
        activate: () => triggerCanvasAt(w1CX, W1.y + W1.h - 34),
      });
    }

    if (typeof W2 !== "undefined") {
      const procDefs = [
        {
          id: "mkt-jam",
          row: 0,
          label: `Procesados · Mermelada (${s.conservas.mermeladaSlots.filter(Boolean).length} de 3 frutas · tenés ${s.frutas})`,
        },
        {
          id: "mkt-preserve",
          row: 1,
          label: `Procesados · Conserva (${s.conservas.conservaSlots.filter(Boolean).length} de 3 verduras · tenés ${s.verduras})`,
        },
        {
          id: "mkt-flour",
          row: 2,
          label: `Procesados · Molienda de Harina (${(s.conservas.harinaSlots || []).filter(Boolean).length} de 2 cereales · tenés ${s.cereales})`,
        },
      ];
      procDefs.forEach((pd) => {
        const pt = getProcesadosSlotPoint(pd.row);
        if (!pt) return;
        list.push({
          id: pd.id,
          zone: "Procesados",
          label: pd.label,
          x: pt.x - 24,
          y: pt.y - 24,
          w: 48,
          h: 48,
          activate: () => triggerCanvasAt(pt.x, pt.y),
        });
      });
    }

    if (typeof W3 !== "undefined" && typeof SLOT_OFFSETS !== "undefined") {
      const cX = W3.x + W3.w / 2;
      const slotIdx = Math.min(2, s.creativo.used);
      const mx = cX + SLOT_OFFSETS[slotIdx];
      const my = W3.y + 150;
      list.push({
        id: "mkt-creative",
        zone: "Reciclaje Creativo",
        label: `Reciclaje Creativo: agregar material (${s.creativo.used} de 3 · tenés ${s.materialReciclado})`,
        x: mx - 40,
        y: my - 40,
        w: 80,
        h: 80,
        activate: () => triggerCanvasAt(mx, my),
      });
    }

    if (typeof W4 !== "undefined") {
      if (!s.mercado.upgraded) {
        list.push({
          id: "mkt-upgrade",
          zone: "Almacén",
          label: `Almacén: mejorar precios por dos (cuesta 50 monedas, tenés ${s.monedas})`,
          x: W4.x + 268,
          y: W4.y - 15,
          w: 186,
          h: 34,
          activate: () => triggerCanvasAt(W4.x + 361, W4.y + 2),
        });
      }
      (s.mercado.customers || []).forEach((c, idx) => {
        if (c.state !== "waiting") return;
        const info = getProductInfoSafe(c.wants);
        const price = info.basePrice * (s.mercado.upgraded ? 2 : 1);
        const stock = typeof getInventory === "function" ? getInventory(c.wants) : 0;
        list.push({
          id: `mkt-cust-${idx}`,
          zone: "Almacén",
          label: `Almacén · Atender cliente ${idx + 1}: pide ${info.label} por ${price} monedas (tenés ${stock})`,
          x: c.x - 56,
          y: c.y - 50,
          w: 112,
          h: 92,
          activate: () => {
            if (typeof window.serveCustomer === "function") {
              window.serveCustomer(c);
              if (window.KimunClassroom) window.KimunClassroom.recordCoopAction();
            }
          },
        });
      });
    }

    return list;
  }

  function getActiveKeyboardTarget() {
    const s = getGameState();
    if (!s || !kbActive || accessibleMode || !getIsPlaying()) return null;
    if (typeof window.isAnyModalOpen === "function" && window.isAnyModalOpen()) return null;

    const inSeedMode = s.currentView === "farm" && s.selectingSeedFor !== null;
    if (kbLastView !== s.currentView || kbLastSeedMode !== inSeedMode) {
      kbFocusIndex = 0;
      kbLastView = s.currentView;
      kbLastSeedMode = inSeedMode;
    }

    const targets = buildKeyboardTargets();
    if (!targets.length) return null;
    if (kbFocusIndex >= targets.length) kbFocusIndex = targets.length - 1;
    if (kbFocusIndex < 0) kbFocusIndex = 0;
    return { target: targets[kbFocusIndex], index: kbFocusIndex, total: targets.length, targets };
  }

  function announceFocusedTarget(info) {
    if (!info || !info.target) return;
    const msg = `${info.target.label}. Elemento ${info.index + 1} de ${info.total}. Presioná Enter para activar.`;
    announce(msg, "polite");
    if (window.KimunA11y && window.KimunA11y.isVoiceEnabled()) {
      window.KimunA11y.speak(info.target.label, { interrupt: true });
    }
  }

  function moveKeyboardFocus(step) {
    const targets = buildKeyboardTargets();
    if (!targets.length) return;
    kbActive = true;
    kbFocusIndex = (kbFocusIndex + step + targets.length) % targets.length;
    announceFocusedTarget({
      target: targets[kbFocusIndex],
      index: kbFocusIndex,
      total: targets.length,
    });
  }

  function jumpKeyboardZone(dir) {
    const targets = buildKeyboardTargets();
    if (!targets.length) return;
    kbActive = true;
    const zones = [];
    targets.forEach((t, idx) => {
      if (!zones.length || zones[zones.length - 1].zone !== t.zone) {
        zones.push({ zone: t.zone, startIndex: idx });
      }
    });
    const currentZone = targets[kbFocusIndex] ? targets[kbFocusIndex].zone : zones[0].zone;
    let zIdx = zones.findIndex((z) => z.zone === currentZone);
    if (zIdx === -1) zIdx = 0;
    const nextZ = (zIdx + dir + zones.length) % zones.length;
    kbFocusIndex = zones[nextZ].startIndex;
    announceFocusedTarget({
      target: targets[kbFocusIndex],
      index: kbFocusIndex,
      total: targets.length,
    });
  }

  // Dibuja el anillo de foco visual sobre el canvas cuando se navega con teclado
  function drawKeyboardFocus(ctx) {
    const info = getActiveKeyboardTarget();
    if (!info || !info.target) return;
    const t = info.target;
    const pad = 4;
    const rx = Math.max(2, t.x - pad);
    const ry = Math.max(2, t.y - pad);
    const rw = Math.min(1000 - rx - 2, t.w + pad * 2);
    const rh = Math.min(680 - ry - 2, t.h + pad * 2);

    const hc = Boolean(window.KimunA11y && window.KimunA11y.isHighContrast());
    const light = document.body.classList.contains("light-theme");

    const outerRing = hc ? "#000000" : "#ffffff";
    const innerRing = hc ? "#00f0ff" : "#2563eb";
    const pillBg = hc ? "#000000" : light ? "#fdf5dc" : "#1e2a36";
    const pillBorder = hc ? "#ffe600" : light ? "#2e7d32" : "#6fd37a";
    const pillText = hc ? "#ffe600" : light ? "#1e293b" : "#ffffff";

    ctx.save();
    ctx.strokeStyle = outerRing;
    ctx.lineWidth = hc ? 7 : 6;
    if (typeof window.rrect === "function") {
      window.rrect(rx, ry, rw, rh, 10);
      ctx.stroke();
      ctx.strokeStyle = innerRing;
      ctx.lineWidth = 3.5;
      window.rrect(rx, ry, rw, rh, 10);
      ctx.stroke();
    } else {
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.strokeStyle = innerRing;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(rx, ry, rw, rh);
    }

    // Píldora legible adaptada al tema activo (solo negro/amarillo en Alto Contraste)
    const labelText = `⌨️ ${t.label} (Enter)`;
    ctx.font = '700 13px "Outfit", Arial, sans-serif';
    const tw = Math.min(960, ctx.measureText(labelText).width + 26);
    const th = 28;
    const lx = Math.max(8, Math.min(1000 - tw - 8, rx + rw / 2 - tw / 2));
    const ly = ry > 36 ? ry - th - 6 : Math.min(680 - th - 6, ry + rh + 6);

    ctx.fillStyle = pillBg;
    if (typeof window.rrect === "function") {
      window.rrect(lx, ly, tw, th, 8);
      ctx.fill();
      ctx.strokeStyle = pillBorder;
      ctx.lineWidth = 2.5;
      window.rrect(lx, ly, tw, th, 8);
      ctx.stroke();
    } else {
      ctx.fillRect(lx, ly, tw, th);
    }
    ctx.fillStyle = pillText;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(labelText, lx + tw / 2, ly + th / 2 + 0.5);
    ctx.restore();
  }

  // ── 5. MODO ACCESIBLE — TABLERO SEMÁNTICO PARA NVDA / TALKBACK / VOICEOVER ──
  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }

  function makeActionBtn(id, label, onClick, opts) {
    const o = opts || {};
    const btn = createEl(
      "button",
      "a11y-action-btn" +
        (o.urgent ? " urgent" : "") +
        (o.ready ? " ready" : "") +
        (o.muted ? " muted" : ""),
      label,
    );
    btn.type = "button";
    btn.dataset.a11yId = id;
    if (o.ariaLabel) btn.setAttribute("aria-label", o.ariaLabel);
    btn.addEventListener("click", () => {
      onClick();
      setTimeout(() => renderAccessibleBoard(true), 20);
    });
    return btn;
  }

  function computeBoardFingerprint(s) {
    if (!s) return "";
    if (s.currentView === "nature") {
      const n = s.nature;
      return [
        "nature",
        Math.round(n.cloudFill / 5),
        n.isRaining ? n.rainType : "dry",
        Math.round(n.riverPurity / 5),
        n.riverTrash.map((t) => t.icon).join(""),
        n.fishes.length,
        Math.round(n.oxygen / 5),
        n.trees.map((t) => t.estado[0]).join(""),
        n.forestTrash.map((t) => t.icon).join(""),
        n.speciesDiscovered.size,
        s.flowers.map((f) => f.estado[0]).join(""),
        s.compost,
        s.humus,
        typeof window.getTrashBagCount === "function" ? window.getTrashBagCount() : s.trashBag.length,
      ].join("|");
    }
    if (s.currentView === "farm") {
      return [
        "farm",
        s.selectingSeedFor,
        s.animals
          .map(
            (a) =>
              `${a.count}:${Math.round(a.food / 10)}:${Math.round(a.water / 10)}:${Math.round(a.clean / 10)}:${a.hasPoop ? 1 : 0}:${a.wool ? 1 : 0}`,
          )
          .join(","),
        s.plots
          .map((p) => `${p.estado[0]}${p.crop ? p.crop.name : ""}${Math.round(p.growth * 10)}`)
          .join(","),
        s.trash ? s.trash.icon : "-",
        s.trashBag.length,
        Math.round(s.wormFood),
        s.wormsReady ? 1 : 0,
        s.compost,
        s.humus,
        s.abonoConejo,
        Object.values(s.seeds).join(","),
      ].join("|");
    }
    return [
      "workshop",
      s.monedas,
      s.lana,
      s.telar.spin,
      s.telar.hilo,
      s.telar.tejido,
      s.frutas,
      s.verduras,
      s.cereales,
      s.conservas.mermelada,
      s.conservas.conserva,
      s.harina,
      s.conservas.mermeladaSlots.join(""),
      s.conservas.conservaSlots.join(""),
      (s.conservas.harinaSlots || []).join(""),
      s.materialReciclado,
      s.creativo.used,
      s.creativo.manualidad,
      s.huevos,
      s.peces,
      s.humus,
      s.abonoConejo,
      s.mercado.upgraded ? 1 : 0,
      s.mercado.totalSold,
      (s.mercado.customers || []).map((c) => `${c.state}:${c.wants}`).join(","),
    ].join("|");
  }

  function renderAccessibleBoard(force) {
    const board = document.getElementById("accessible-board");
    const s = getGameState();
    if (!board || !s || !accessibleMode) return;

    const fp = computeBoardFingerprint(s);
    if (!force && fp === lastBoardFingerprint) return;
    lastBoardFingerprint = fp;

    // Guardar foco actual dentro del tablero para restaurarlo tras actualizar
    const activeEl = document.activeElement;
    const activeA11yId =
      activeEl && board.contains(activeEl) && activeEl.dataset
        ? activeEl.dataset.a11yId
        : null;

    board.innerHTML = "";

    const header = createEl("div", "a11y-board-header");
    const viewTitle =
      s.currentView === "nature"
        ? "🏞️ Escenario activo: Naturaleza de San Luis"
        : s.currentView === "farm"
          ? "🌾 Escenario activo: Granja Agroecológica"
          : "🏪 Escenario activo: Mercado";
    header.appendChild(createEl("h2", "a11y-board-title", viewTitle));
    header.appendChild(
      createEl(
        "p",
        "a11y-board-tip",
        "Modo Accesible activo (ritmo tranquilo) · Atajos: 1 Naturaleza · 2 Granja · 3 Mercado · R Resumen · K Kimün",
      ),
    );
    board.appendChild(header);

    const grid = createEl("div", "a11y-zones-grid");

    if (s.currentView === "nature") {
      const n = s.nature;

      // Ciclo del Agua
      const zSky = createEl("section", "a11y-zone a11y-zone-full");
      zSky.setAttribute("aria-labelledby", "a11y-h-sky");
      const hSky = createEl("h3", "", "☀️ Ciclo del Agua");
      hSky.id = "a11y-h-sky";
      zSky.appendChild(hSky);
      zSky.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          n.isRaining
            ? n.rainType === "clean"
              ? `Lloviendo fuerte (lluvia limpia, ${Math.ceil(n.rainTimer)}s restantes). Esperá a que baje la crecida antes de acercarte al río o al dique.`
              : `Lloviendo (lluvia sucia, ${Math.ceil(n.rainTimer)}s restantes). Limpiá el río y el bosque cuando escampe.`
            : `Nube cargada al ${Math.round(n.cloudFill)}%. Bolsa de reciclaje: ${typeof window.getTrashBagCount === "function" ? window.getTrashBagCount() : s.trashBag.length} residuos.`,
        ),
      );
      grid.appendChild(zSky);

      // El Río
      const zRio = createEl("section", "a11y-zone");
      zRio.setAttribute("aria-labelledby", "a11y-h-rio");
      const hRio = createEl("h3", "", "🌊 El Río");
      hRio.id = "a11y-h-rio";
      zRio.appendChild(hRio);
      zRio.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Pureza del agua: ${Math.round(n.riverPurity)}%. Residuos flotando: ${n.riverTrash.length}.`,
        ),
      );
      const rioActions = createEl("div", "a11y-actions");
      if (n.riverTrash.length === 0) {
        rioActions.appendChild(createEl("p", "a11y-zone-status", "El río está limpio por ahora."));
      } else {
        n.riverTrash.forEach((item, idx) => {
          const name = trashName(item.icon);
          rioActions.appendChild(
            makeActionBtn(
              `a11y-rio-${idx}`,
              `${item.icon} Sacar ${name}`,
              () => triggerCanvasAt(item.x, item.y),
              { ready: !n.isRaining, ariaLabel: `Sacar ${name} del río` },
            ),
          );
        });
      }
      zRio.appendChild(rioActions);
      grid.appendChild(zRio);

      // El Dique
      const zDique = createEl("section", "a11y-zone");
      zDique.setAttribute("aria-labelledby", "a11y-h-dique");
      const hDique = createEl("h3", "", "🐟 El Dique");
      hDique.id = "a11y-h-dique";
      zDique.appendChild(hDique);
      zDique.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Peces en el dique: ${n.fishes.length}. Oxígeno: ${Math.round(n.oxygen)}%. ${n.fishes.length <= 3 ? "Dejá al menos 3 peces para cuidar el equilibrio." : "Podés pescar con equilibrio."}`,
        ),
      );
      const diqueActions = createEl("div", "a11y-actions");
      // Agrupar peces disponibles por especie para evitar 10 botones repetidos
      const speciesSeen = new Map();
      n.fishes.forEach((f) => {
        const sp = f.nombre || "Pez";
        if (!speciesSeen.has(sp)) speciesSeen.set(sp, { count: 0, sample: f });
        speciesSeen.get(sp).count++;
      });
      speciesSeen.forEach((info, spName) => {
        diqueActions.appendChild(
          makeActionBtn(
            `a11y-fish-${spName}`,
            `🎣 Pescar ${spName} (${info.count} en el dique)`,
            () => triggerCanvasAt(info.sample.x, info.sample.y),
            {
              ready: n.fishes.length > 3 && !n.isRaining,
              muted: n.fishes.length <= 3 || n.isRaining,
              ariaLabel: `Pescar ${spName}. Hay ${info.count} de esta especie y ${n.fishes.length} peces en total.`,
            },
          ),
        );
      });
      zDique.appendChild(diqueActions);
      grid.appendChild(zDique);

      // El Bosque Nativo
      const zBosque = createEl("section", "a11y-zone");
      zBosque.setAttribute("aria-labelledby", "a11y-h-bosque");
      const hBosque = createEl("h3", "", "🌲 El Bosque Nativo");
      hBosque.id = "a11y-h-bosque";
      zBosque.appendChild(hBosque);
      const fires = n.trees.filter((t) => t.estado === "fuego");
      const burned = n.trees.filter((t) => t.estado === "quemado");
      const healthy = n.trees.filter((t) => t.estado === "sano").length;
      zBosque.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Árboles sanos: ${healthy} de ${n.trees.length}. Incendios: ${fires.length}. Quemados: ${burned.length}. Basura en el suelo: ${n.forestTrash.length}. Fichas de fauna: ${n.speciesDiscovered.size} de ${n.fauna.length}.`,
        ),
      );
      const bosqueActions = createEl("div", "a11y-actions");
      fires.forEach((t, idx) => {
        bosqueActions.appendChild(
          makeActionBtn(
            `a11y-fire-${idx}`,
            `🔥 ¡Apagar incendio ${idx + 1}!`,
            () => triggerCanvasAt(t.x, t.y),
            { urgent: true, ariaLabel: `Urgente: apagar foco de incendio ${idx + 1} en el bosque` },
          ),
        );
      });
      burned.forEach((t, idx) => {
        bosqueActions.appendChild(
          makeActionBtn(
            `a11y-replant-${idx}`,
            `🌱 Replantar árbol ${idx + 1} (usa 1 Compost o Humus)`,
            () => triggerCanvasAt(t.x, t.y),
            { ready: s.compost > 0 || s.humus > 0 },
          ),
        );
      });
      n.forestTrash.forEach((ft, idx) => {
        const name = trashName(ft.icon);
        bosqueActions.appendChild(
          makeActionBtn(
            `a11y-ftrash-${idx}`,
            `${ft.icon} Levantar ${name}`,
            () => triggerCanvasAt(ft.x, ft.y),
            { ready: true },
          ),
        );
      });
      n.fauna.forEach((an, idx) => {
        if (an.perched && (!n.trees[an.treeIdx] || n.trees[an.treeIdx].estado !== "sano")) {
          return;
        }
        const discovered = n.speciesDiscovered.has(an.nombre);
        bosqueActions.appendChild(
          makeActionBtn(
            `a11y-fauna-${idx}`,
            `${an.emoji} Ficha: ${an.nombre}${discovered ? " ✅" : ""}`,
            () => openFaunaDirectly(an),
            { ariaLabel: `Abrir ficha educativa de ${an.nombre}${discovered ? ", ya descubierta" : ""}` },
          ),
        );
      });
      zBosque.appendChild(bosqueActions);
      grid.appendChild(zBosque);

      // Polinizadores
      const zPol = createEl("section", "a11y-zone");
      zPol.setAttribute("aria-labelledby", "a11y-h-pol");
      const hPol = createEl("h3", "", "🐝 Polinizadores");
      hPol.id = "a11y-h-pol";
      zPol.appendChild(hPol);
      const closedFlowers = s.flowers.filter((f) => f.estado === "cerrada");
      const openFlowers = s.flowers.filter((f) => f.estado !== "cerrada");
      zPol.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Flores cerradas para polinizar: ${closedFlowers.length}. Flores listas para cosechar fruta: ${openFlowers.length}.`,
        ),
      );
      const polActions = createEl("div", "a11y-actions");
      polActions.appendChild(
        makeActionBtn(
          "a11y-pol-go",
          `🐝 Guiar polinizador a una flor (${closedFlowers.length} disponibles)`,
          () => {
            const freePol =
              s.pollinators.find((p) => p.target === null) || s.pollinators[0];
            if (freePol && typeof window.assignPollinatorToFlower === "function") {
              window.assignPollinatorToFlower(freePol);
            }
          },
          { ready: closedFlowers.length > 0, muted: closedFlowers.length === 0 },
        ),
      );
      openFlowers.forEach((f, idx) => {
        polActions.appendChild(
          makeActionBtn(
            `a11y-flower-harvest-${idx}`,
            `🍎 Cosechar fruta de flor ${idx + 1}`,
            () => triggerCanvasAt(f.x, f.y - 22),
            { ready: true },
          ),
        );
      });
      zPol.appendChild(polActions);
      grid.appendChild(zPol);
    } else if (s.currentView === "farm") {
      // Si el usuario eligió una parcela vacía, mostrar selector semántico de semillas arriba
      if (s.selectingSeedFor !== null) {
        const isBottomRow = s.selectingSeedFor >= 6;
        const zSeed = createEl("section", "a11y-zone a11y-zone-full");
        zSeed.setAttribute("aria-labelledby", "a11y-h-seed");
        const hSeed = createEl(
          "h3",
          "",
          `🌱 Elegí qué plantar en la Parcela ${s.selectingSeedFor + 1} (${isBottomRow ? "Cereales y Forraje" : "Frutas y Verduras"})`,
        );
        hSeed.id = "a11y-h-seed";
        zSeed.appendChild(hSeed);
        zSeed.appendChild(
          createEl("p", "a11y-zone-status", `Compost disponible: ${s.compost}. Cada siembra usa 1 semilla y 1 compost.`),
        );
        const seedActions = createEl("div", "a11y-actions");
        if (typeof activeSeedButtons !== "undefined" && activeSeedButtons.length) {
          activeSeedButtons.forEach((btn, idx) => {
            const cnt = s.seeds[btn.crop.name] || 0;
            seedActions.appendChild(
              makeActionBtn(
                `a11y-seed-${idx}`,
                `${btn.crop.emoji} ${btn.crop.name} (tenés ${cnt} · rinde +${btn.crop.yield})`,
                () => triggerCanvasAt(btn.x + btn.w / 2, btn.y + btn.h / 2),
                { ready: cnt > 0 && s.compost > 0, muted: cnt <= 0 },
              ),
            );
          });
        }
        seedActions.appendChild(
          makeActionBtn(
            "a11y-seed-cancel",
            "✖ Cancelar selección de semilla",
            () => {
              s.selectingSeedFor = null;
            },
            { urgent: false },
          ),
        );
        zSeed.appendChild(seedActions);
        grid.appendChild(zSeed);
      }

      // Corral
      const zCorral = createEl("section", "a11y-zone");
      zCorral.setAttribute("aria-labelledby", "a11y-h-corral");
      const hCorral = createEl("h3", "", "🐑 El Corral");
      hCorral.id = "a11y-h-corral";
      zCorral.appendChild(hCorral);
      zCorral.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Cuidá a cada animal. Verduras disponibles: ${s.verduras}. Cereales disponibles: ${s.cereales}.`,
        ),
      );
      const corralActions = createEl("div", "a11y-actions");
      s.animals.forEach((a, i) => {
        const r = typeof animalRect === "function" ? animalRect(i) : null;
        const actionDesc = getAnimalActionLabel(a);
        const isUrgent = a.hasPoop || a.food < 45 || a.water < 45 || a.clean < 45;
        corralActions.appendChild(
          makeActionBtn(
            `a11y-animal-${i}`,
            `${a.emoji} ${a.nombre} (x${a.count || 1}): ${actionDesc}`,
            () => {
              if (r) triggerCanvasAt(r.x + r.w / 2, r.y + r.h / 2);
            },
            {
              urgent: isUrgent,
              ready: !isUrgent && a.wool,
              ariaLabel: `${a.nombre}, comida ${Math.round(a.food)} por ciento, agua ${Math.round(a.water)} por ciento, limpieza ${Math.round(a.clean)} por ciento. Acción: ${actionDesc}.`,
            },
          ),
        );
      });
      zCorral.appendChild(corralActions);
      grid.appendChild(zCorral);

      // Huerta
      const zHuerta = createEl("section", "a11y-zone");
      zHuerta.setAttribute("aria-labelledby", "a11y-h-huerta");
      const hHuerta = createEl("h3", "", "🥕 La Huerta (12 parcelas)");
      hHuerta.id = "a11y-h-huerta";
      zHuerta.appendChild(hHuerta);
      const readyCount = s.plots.filter((p) => p.estado === "listo").length;
      const growingCount = s.plots.filter((p) => p.estado === "creciendo").length;
      zHuerta.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Listas para cosechar: ${readyCount}. Creciendo: ${growingCount}. Compost disponible: ${s.compost}. Parcelas 1 a 6: frutas y verduras. Parcelas 7 a 12: cereales y forraje.`,
        ),
      );
      const huertaActions = createEl("div", "a11y-actions");
      s.plots.forEach((p, i) => {
        const r = typeof plotRect === "function" ? plotRect(i) : null;
        let lbl = `🌱 Parcela ${i + 1}: Vacía · Plantar`;
        let isReady = false;
        let isUrgent = false;
        if (p.estado === "creciendo" && p.crop) {
          const dry = p.agua < 0.3;
          lbl = `${p.crop.emoji} Parcela ${i + 1}: ${p.crop.name} ${Math.round(p.growth * 100)}% · ${dry ? "¡Regar ya!" : "Regar"}`;
          isUrgent = dry;
        } else if (p.estado === "listo" && p.crop) {
          lbl = `✨ Parcela ${i + 1}: ${p.crop.name} lista · Cosechar`;
          isReady = true;
        }
        huertaActions.appendChild(
          makeActionBtn(
            `a11y-plot-${i}`,
            lbl,
            () => {
              if (r) triggerCanvasAt(r.x + r.w / 2, r.y + r.h / 2);
            },
            { ready: isReady, urgent: isUrgent },
          ),
        );
      });
      zHuerta.appendChild(huertaActions);
      grid.appendChild(zHuerta);

      // Reciclaje
      const zRec = createEl("section", "a11y-zone");
      zRec.setAttribute("aria-labelledby", "a11y-h-rec");
      const hRec = createEl("h3", "", "♻️ Reciclaje");
      hRec.id = "a11y-h-rec";
      zRec.appendChild(hRec);
      zRec.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          s.trash
            ? `Residuo para clasificar ahora: ${s.trash.icon} ${trashName(s.trash.icon)}. Quedan ${s.trashBag.length} más en la bolsa.`
            : "Bolsa vacía. Juntá residuos en Naturaleza o cosechá en la Huerta.",
        ),
      );
      const recActions = createEl("div", "a11y-actions");
      if (typeof BINS !== "undefined") {
        BINS.forEach((b, i) => {
          const r = typeof binRect === "function" ? binRect(i) : null;
          recActions.appendChild(
            makeActionBtn(
              `a11y-bin-${i}`,
              `${b.icon} Tacho ${b.nombre}`,
              () => {
                if (r) triggerCanvasAt(r.x + r.w / 2, r.y + r.h / 2);
              },
              {
                ready: Boolean(s.trash),
                muted: !s.trash,
                ariaLabel: s.trash
                  ? `Tirar ${trashName(s.trash.icon)} en el tacho ${b.nombre}`
                  : `Tacho ${b.nombre}, sin residuos esperando`,
              },
            ),
          );
        });
      }
      zRec.appendChild(recActions);
      grid.appendChild(zRec);

      // Lombricompostera
      const zLomb = createEl("section", "a11y-zone");
      zLomb.setAttribute("aria-labelledby", "a11y-h-lomb");
      const hLomb = createEl("h3", "", "🪱 Lombricompostera");
      hLomb.id = "a11y-h-lomb";
      zLomb.appendChild(hLomb);
      zLomb.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          s.wormsReady
            ? "¡Humus listo para juntar! Tocá el botón Juntar Humus."
            : `Progreso orgánico: ${Math.round(s.wormFood)}%. Compost: ${s.compost}. Abono de conejo: ${s.abonoConejo}. Humus: ${s.humus}.`,
        ),
      );
      const lombActions = createEl("div", "a11y-actions");
      if (typeof P3_lomb !== "undefined" && typeof BOX_X !== "undefined") {
        const cardX = P3_lomb.x + 12;
        const cardY = P3_lomb.y + 24;
        const cardCX = cardX + 86;
        const btnX = cardCX - 78;
        if (s.wormsReady) {
          lombActions.appendChild(
            makeActionBtn(
              "a11y-worm-collect",
              "🪱 ¡Juntar +1 Humus listo!",
              () => triggerCanvasAt(BOX_X + BOX_W / 2, BOX_Y + BOX_H / 2),
              { ready: true },
            ),
          );
        }
        lombActions.appendChild(
          makeActionBtn(
            "a11y-worm-compost",
            `🍃 Alimentar con 1 Compost (+30% · tenés ${s.compost})`,
            () => triggerCanvasAt(cardCX, cardY + 67),
            { ready: s.compost > 0 && !s.wormsReady, muted: s.compost <= 0 || s.wormsReady },
          ),
        );
        lombActions.appendChild(
          makeActionBtn(
            "a11y-worm-rabbit",
            `🐰 Usar 1 Abono de conejo (+60% · tenés ${s.abonoConejo})`,
            () => triggerCanvasAt(btnX + 37, cardY + 100),
            { ready: s.abonoConejo > 0 && !s.wormsReady, muted: s.abonoConejo <= 0 || s.wormsReady },
          ),
        );
        lombActions.appendChild(
          makeActionBtn(
            "a11y-worm-rcompost",
            `🐰 Convertir Abono de conejo en +4 Compost`,
            () => triggerCanvasAt(btnX + 118, cardY + 100),
            { ready: s.abonoConejo > 0, muted: s.abonoConejo <= 0 },
          ),
        );
      }
      zLomb.appendChild(lombActions);
      grid.appendChild(zLomb);
    } else {
      // Mercado (workshop)
      const rankName = typeof window.getRank === "function" ? window.getRank().name : "Aprendiz";

      // Telar
      const zTelar = createEl("section", "a11y-zone");
      zTelar.setAttribute("aria-labelledby", "a11y-h-telar");
      const hTelar = createEl("h3", "", "🧶 El Telar");
      hTelar.id = "a11y-h-telar";
      zTelar.appendChild(hTelar);
      zTelar.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Lana: ${s.lana}. Hilo: ${s.telar.hilo}. Tejidos: ${s.telar.tejido}. Hilado actual: ${Math.round(s.telar.spin / 20)} de 5 toques.`,
        ),
      );
      const telarActions = createEl("div", "a11y-actions");
      if (typeof W1 !== "undefined") {
        const w1CX = W1.x + W1.w / 2;
        telarActions.appendChild(
          makeActionBtn(
            "a11y-telar-spin",
            `☸️ Girar rueca (${Math.round(s.telar.spin / 20)}/5)`,
            () => triggerCanvasAt(w1CX, W1.y + 118),
            { ready: s.lana > 0, muted: s.lana <= 0 },
          ),
        );
        telarActions.appendChild(
          makeActionBtn(
            "a11y-telar-weave",
            `🧣 Tejer abrigo (usa 2 hilos · tenés ${s.telar.hilo})`,
            () => triggerCanvasAt(w1CX, W1.y + W1.h - 34),
            { ready: s.telar.hilo >= 2, muted: s.telar.hilo < 2 },
          ),
        );
      }
      zTelar.appendChild(telarActions);
      grid.appendChild(zTelar);

      // Procesados
      const zProc = createEl("section", "a11y-zone");
      zProc.setAttribute("aria-labelledby", "a11y-h-proc");
      const hProc = createEl("h3", "", "🍯 Procesados");
      hProc.id = "a11y-h-proc";
      zProc.appendChild(hProc);
      zProc.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Mermeladas: ${s.conservas.mermelada} · Conservas: ${s.conservas.conserva} · Harina: ${s.harina}.`,
        ),
      );
      const procActions = createEl("div", "a11y-actions");
      const jamDone = s.conservas.mermeladaSlots.filter(Boolean).length;
      const consDone = s.conservas.conservaSlots.filter(Boolean).length;
      const flourDone = (s.conservas.harinaSlots || []).filter(Boolean).length;
      procActions.appendChild(
        makeActionBtn(
          "a11y-proc-jam",
          `🍯 Agregar fruta a Mermelada (${jamDone}/3 · tenés ${s.frutas} frutas)`,
          () => {
            const pt = getProcesadosSlotPoint(0);
            if (pt) triggerCanvasAt(pt.x, pt.y);
          },
          { ready: s.frutas > 0, muted: s.frutas <= 0 },
        ),
      );
      procActions.appendChild(
        makeActionBtn(
          "a11y-proc-cons",
          `🥫 Agregar verdura a Conserva (${consDone}/3 · tenés ${s.verduras} verduras)`,
          () => {
            const pt = getProcesadosSlotPoint(1);
            if (pt) triggerCanvasAt(pt.x, pt.y);
          },
          { ready: s.verduras > 0, muted: s.verduras <= 0 },
        ),
      );
      procActions.appendChild(
        makeActionBtn(
          "a11y-proc-flour",
          `🥖 Moler cereal para Harina (${flourDone}/2 · tenés ${s.cereales} cereales)`,
          () => {
            const pt = getProcesadosSlotPoint(2);
            if (pt) triggerCanvasAt(pt.x, pt.y);
          },
          { ready: s.cereales > 0, muted: s.cereales <= 0 },
        ),
      );
      zProc.appendChild(procActions);
      grid.appendChild(zProc);

      // Reciclaje Creativo
      const zCre = createEl("section", "a11y-zone");
      zCre.setAttribute("aria-labelledby", "a11y-h-cre");
      const hCre = createEl("h3", "", "🎨 Reciclaje Creativo");
      hCre.id = "a11y-h-cre";
      zCre.appendChild(hCre);
      zCre.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Manualidades: ${s.creativo.manualidad}. Material reciclado: ${s.materialReciclado}. Progreso: ${s.creativo.used} de 3.`,
        ),
      );
      const creActions = createEl("div", "a11y-actions");
      if (typeof W3 !== "undefined" && typeof SLOT_OFFSETS !== "undefined") {
        creActions.appendChild(
          makeActionBtn(
            "a11y-cre-add",
            `📦 Agregar material a Manualidad (${s.creativo.used}/3)`,
            () => {
              const slotIdx = Math.min(2, s.creativo.used);
              triggerCanvasAt(W3.x + W3.w / 2 + SLOT_OFFSETS[slotIdx], W3.y + 150);
            },
            { ready: s.materialReciclado > 0, muted: s.materialReciclado <= 0 },
          ),
        );
      }
      zCre.appendChild(creActions);
      grid.appendChild(zCre);

      // Almacén
      const zAlm = createEl("section", "a11y-zone");
      zAlm.setAttribute("aria-labelledby", "a11y-h-alm");
      const hAlm = createEl("h3", "", "🧺 Almacén");
      hAlm.id = "a11y-h-alm";
      zAlm.appendChild(hAlm);
      zAlm.appendChild(
        createEl(
          "p",
          "a11y-zone-status",
          `Monedas: ${s.monedas}. Rango: ${rankName} (${s.mercado.totalSold} ventas). ${s.mercado.upgraded ? "Precios x2 activos." : "Podés mejorar precios x2 por 50 monedas."}`,
        ),
      );
      const almActions = createEl("div", "a11y-actions");
      if (!s.mercado.upgraded && typeof W4 !== "undefined") {
        almActions.appendChild(
          makeActionBtn(
            "a11y-mkt-upg",
            `⭐ Mejorar Almacén x2 (50 monedas)`,
            () => triggerCanvasAt(W4.x + 361, W4.y + 2),
            { ready: s.monedas >= 50, muted: s.monedas < 50 },
          ),
        );
      }
      const waiting = (s.mercado.customers || []).filter((c) => c.state === "waiting");
      if (waiting.length === 0) {
        almActions.appendChild(
          createEl(
            "p",
            "a11y-zone-status",
            "Todavía no hay clientes esperando. Cuando tengas productos listos, llegan solos.",
          ),
        );
      } else {
        waiting.forEach((c, idx) => {
          const info = getProductInfoSafe(c.wants);
          const price = info.basePrice * (s.mercado.upgraded ? 2 : 1);
          const stock = typeof getInventory === "function" ? getInventory(c.wants) : 0;
          almActions.appendChild(
            makeActionBtn(
              `a11y-cust-${idx}`,
              `${info.emoji} Vender ${info.label} (+${price} monedas · tenés ${stock})`,
              () => {
                if (typeof window.serveCustomer === "function") window.serveCustomer(c);
              },
              { ready: stock > 0, muted: stock <= 0 },
            ),
          );
        });
      }
      zAlm.appendChild(almActions);
      grid.appendChild(zAlm);
    }

    board.appendChild(grid);

    // Restaurar foco sin sacudir el cursor de NVDA / TalkBack / VoiceOver
    if (activeA11yId) {
      const sameBtn = board.querySelector(`[data-a11y-id="${activeA11yId}"]`);
      if (sameBtn) {
        sameBtn.focus();
      } else {
        const firstBtn = board.querySelector("button.a11y-action-btn");
        if (firstBtn) firstBtn.focus();
      }
    }
  }

  function syncAccessibleModeUI() {
    document.body.classList.toggle("a11y-mode", accessibleMode);
    const board = document.getElementById("accessible-board");
    const canvasEl = document.getElementById("game");
    const btn = document.getElementById("btn-a11y-mode");

    if (board) board.hidden = !accessibleMode;
    if (canvasEl) {
      if (accessibleMode) {
        canvasEl.setAttribute("aria-hidden", "true");
        canvasEl.setAttribute("tabindex", "-1");
      } else {
        canvasEl.removeAttribute("aria-hidden");
        canvasEl.setAttribute("tabindex", "0");
      }
    }
    if (btn) {
      btn.innerHTML = accessibleMode
        ? "<span>♿</span> Modo Accesible (Teclado y Lector): ON"
        : "<span>♿</span> Modo Accesible (Teclado y Lector): OFF";
      btn.classList.toggle("active", accessibleMode);
      btn.setAttribute("aria-pressed", String(accessibleMode));
    }

    if (accessibleMode) {
      lastBoardFingerprint = "";
      renderAccessibleBoard(true);
      if (!boardSyncTimer) {
        boardSyncTimer = setInterval(() => {
          if (accessibleMode && getIsPlaying()) {
            renderAccessibleBoard(false);
          }
        }, 400);
      }
    } else if (boardSyncTimer) {
      clearInterval(boardSyncTimer);
      boardSyncTimer = null;
    }

    if (typeof window.resizeCanvas === "function") {
      requestAnimationFrame(window.resizeCanvas);
    }
  }

  function toggleAccessibleMode(forceVal, silent) {
    accessibleMode = typeof forceVal === "boolean" ? forceVal : !accessibleMode;
    try {
      localStorage.setItem(STORAGE_KEY_A11Y_MODE, accessibleMode ? "1" : "0");
    } catch (_) {}
    syncAccessibleModeUI();

    if (typeof window.playSound === "function") window.playSound("pop");
    if (!silent) {
      const msg = accessibleMode
        ? "♿ Modo Accesible activado: tablero de botones para teclado y lectores de pantalla con ritmo tranquilo."
        : "♿ Modo Accesible desactivado: volvés al tablero gráfico.";
      announce(msg, "polite");
      if (typeof window.showToast === "function") {
        window.showToast(accessibleMode ? "♿ Modo Accesible activado" : "♿ Modo Accesible desactivado");
      }
      if (window.KimunA11y && window.KimunA11y.isVoiceEnabled()) {
        window.KimunA11y.speak(msg, { interrupt: true });
      }
    }
  }

  // ── 6. EVENTOS DE TECLADO GLOBALES Y DEL CANVAS ──
  function initKeyboardNavigation() {
    const canvasEl = document.getElementById("game");
    document.addEventListener(
      "pointerdown",
      () => {
        lastPointerDownAt = Date.now();
        kbActive = false;
      },
      true,
    );
    if (canvasEl) {
      canvasEl.addEventListener("focus", () => {
        // Solo activar el cartel de teclado si llegó por teclado (no al hacer clic con mouse/touch)
        if (Date.now() - lastPointerDownAt < 350) return;
        if (!accessibleMode && getIsPlaying()) {
          kbActive = true;
          const info = getActiveKeyboardTarget();
          if (info) announceFocusedTarget(info);
        }
      });
      canvasEl.addEventListener("mousedown", () => {
        lastPointerDownAt = Date.now();
        kbActive = false;
      });
    }

    const skipLink = document.getElementById("skip-to-game");
    if (skipLink) {
      skipLink.addEventListener("click", (e) => {
        e.preventDefault();
        if (accessibleMode) {
          const board = document.getElementById("accessible-board");
          const firstBtn = board && board.querySelector("button.a11y-action-btn");
          if (firstBtn) firstBtn.focus();
          else if (board) {
            board.setAttribute("tabindex", "-1");
            board.focus();
          }
        } else if (canvasEl) {
          canvasEl.focus();
        }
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
      if (typeof window.isAnyModalOpen === "function" && window.isAnyModalOpen()) return;

      const key = event.key;
      const lower = key.toLowerCase();

      // Atajos directos de escenario y modales principales
      if (lower === "1") {
        event.preventDefault();
        if (typeof window.switchView === "function") window.switchView("nature");
        return;
      }
      if (lower === "2") {
        event.preventDefault();
        if (typeof window.switchView === "function") window.switchView("farm");
        return;
      }
      if (lower === "3") {
        event.preventDefault();
        if (typeof window.switchView === "function") window.switchView("workshop");
        return;
      }
      if (lower === "k") {
        event.preventDefault();
        if (typeof window.openKimunModal === "function") window.openKimunModal();
        return;
      }
      if (lower === "t") {
        event.preventDefault();
        if (typeof window.openShop === "function") window.openShop();
        return;
      }
      if (lower === "m") {
        event.preventDefault();
        if (typeof window.openMedalsModal === "function") window.openMedalsModal();
        return;
      }
      if (lower === "i") {
        event.preventDefault();
        if (typeof window.openInventoryModal === "function") window.openInventoryModal();
        return;
      }
      if (lower === "a") {
        event.preventDefault();
        const modal = document.getElementById("access-modal");
        if (modal) modal.style.display = "flex";
        return;
      }

      // Si el usuario está sobre una pestaña (role="tab"), dejar que ArrowLeft/ArrowRight naveguen las pestañas
      const activeRole = document.activeElement && document.activeElement.getAttribute("role");
      if (activeRole === "tab" && (key === "ArrowLeft" || key === "ArrowRight")) {
        return;
      }

      // Navegación con flechas dentro del Modo Accesible (#accessible-board)
      if (accessibleMode) {
        if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(key)) {
          const board = document.getElementById("accessible-board");
          const btns = board ? Array.from(board.querySelectorAll("button.a11y-action-btn")) : [];
          if (!btns.length) return;
          event.preventDefault();
          const curIdx = btns.indexOf(document.activeElement);
          const dir = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
          const nextIdx =
            curIdx === -1 ? (dir > 0 ? 0 : btns.length - 1) : (curIdx + dir + btns.length) % btns.length;
          btns[nextIdx].focus();
        }
        return;
      }

      // Navegación por teclado sobre el canvas: las flechas SIEMPRE funcionan (incluso tras hacer clic en un botón)
      if (key === "ArrowRight" || key === "ArrowDown") {
        event.preventDefault();
        if (canvasEl && document.activeElement !== canvasEl) canvasEl.focus();
        moveKeyboardFocus(1);
      } else if (key === "ArrowLeft" || key === "ArrowUp") {
        event.preventDefault();
        if (canvasEl && document.activeElement !== canvasEl) canvasEl.focus();
        moveKeyboardFocus(-1);
      } else if (key === "PageDown") {
        event.preventDefault();
        if (canvasEl && document.activeElement !== canvasEl) canvasEl.focus();
        jumpKeyboardZone(1);
      } else if (key === "PageUp") {
        event.preventDefault();
        if (canvasEl && document.activeElement !== canvasEl) canvasEl.focus();
        jumpKeyboardZone(-1);
      } else if ((key === "Enter" || key === " ") && kbActive && document.activeElement === canvasEl) {
        const info = getActiveKeyboardTarget();
        if (info && info.target) {
          event.preventDefault();
          info.target.activate();
        }
      }
    });
  }

  function onViewChanged(view) {
    kbFocusIndex = 0;
    kbLastView = view;
    const viewName =
      view === "nature" ? "Naturaleza" : view === "farm" ? "Granja" : "Mercado";
    if (getIsPlaying()) {
      announce(`Cambiaste al escenario ${viewName}.`, "polite");
    }
    const viewTablist = document.querySelector(".view-tabs");
    if (viewTablist) syncTablistSelection(viewTablist);
    if (accessibleMode) {
      lastBoardFingerprint = "";
      renderAccessibleBoard(true);
    }
  }

  function reset() {
    accessibleMode = false;
    kbActive = false;
    kbFocusIndex = 0;
    try {
      localStorage.removeItem(STORAGE_KEY_A11Y_MODE);
    } catch (_) {}
    syncAccessibleModeUI();
  }

  function init() {
    try {
      accessibleMode = localStorage.getItem(STORAGE_KEY_A11Y_MODE) === "1";
    } catch (_) {}

    initModalAccessibility();
    initTablistAccessibility();
    initKeyboardNavigation();
    syncAccessibleModeUI();

    // Monitorear eventos vivos del juego cada 600ms para anuncios de lector de pantalla
    setInterval(checkLiveGameEvents, 600);
  }

  window.KimunA11y2 = {
    init,
    announce,
    toggleAccessibleMode,
    isAccessibleMode: () => accessibleMode,
    getTimeScale: () => (accessibleMode ? 0.5 : 1),
    drawKeyboardFocus,
    onViewChanged,
    renderAccessibleBoard,
    reset,
  };

  window.toggleAccessibleMode = () => toggleAccessibleMode();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
