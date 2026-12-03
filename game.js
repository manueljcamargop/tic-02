"use strict";
// TIC · Crea tu juego. Editor de juegos musicales (Camino de casillas) con recursos propios de la app.
// El universitario sortea un caso, crea las preguntas y comparte el juego por enlace. Sin servidor.
(function () {
  const EDADES = ["5 a 6 años", "7 a 8 años", "9 a 10 años", "11 a 12 años"];
  const TEMAS = [
    { name: "El pulso", hint: "Bombo, pulso lento y rápido, ritmo de cumbia" },
    { name: "Grave y agudo", hint: "Notas de marimba, bombo frente a hi-hat, parche frente a palito" },
    { name: "Lento y rápido", hint: "Pulso lento, pulso rápido y tus creaciones a distintas velocidades" },
    { name: "La cumbia y la tambora", hint: "Parche, palito y el ritmo de cumbia" },
    { name: "Los sonidos de la batería", hint: "Bombo, caja y hi-hat" },
    { name: "Melodías que suben y bajan", hint: "Notas de marimba y melodías que suben o bajan" },
  ];
  const BANK = [
    { id: "kick", label: "Bombo", group: "Batería" },
    { id: "snare", label: "Caja", group: "Batería" },
    { id: "clap", label: "Hi-hat", group: "Batería" },
    { id: "tparche", label: "Parche", group: "Tambora" },
    { id: "tpalito", label: "Palito", group: "Tambora" },
    { id: "guia", label: "Ritmo de cumbia (grabación)", group: "Tambora" },
    { id: "n0", label: "Do", group: "Marimba" },
    { id: "n1", label: "Re", group: "Marimba" },
    { id: "n2", label: "Mi", group: "Marimba" },
    { id: "n3", label: "Sol", group: "Marimba" },
    { id: "n4", label: "La", group: "Marimba" },
    { id: "n5", label: "Do agudo", group: "Marimba" },
    { id: "up", label: "Do-Mi-Sol (sube)", group: "Melodías" },
    { id: "down", label: "Sol-Mi-Do (baja)", group: "Melodías" },
    { id: "same", label: "Mi-Mi-Mi (se queda)", group: "Melodías" },
    { id: "slow", label: "Pulso lento", group: "Pulso" },
    { id: "fast", label: "Pulso rápido", group: "Pulso" },
  ];
  const TYPES = {
    listen: { label: "Escucha y elige", icon: "🎧" },
    tf: { label: "Verdadero o falso", icon: "✅" },
    choice: { label: "Opción múltiple", icon: "❓" },
    order: { label: "Ordena los sonidos", icon: "🔀" },
    match: { label: "Empareja", icon: "🔗" },
    odd: { label: "¿Cuál es diferente?", icon: "👂" },
    complete: { label: "Completa el ritmo", icon: "🥁" },
    dictation: { label: "Dictado rítmico", icon: "✏️" },
  };
  const ROW_NAMES = { kick: "Bombo", snare: "Caja", clap: "Hi-hat", tparche: "Parche", tpalito: "Palito" };
  const mkR = (id, label, tempo, rows, steps) => ({ id, label, tempo, pattern: Object.fromEntries(Object.entries(rows).map(([k, hits]) => [k, [...Array(steps)].map((_, i) => hits.includes(i))])) });
  const RHYTHMS = {
    pulso: mkR("rd", "Pulso: bombo en cada tiempo", 80, { kick: [0, 4, 8, 12], snare: [], clap: [] }, 16),
    pop: mkR("rd", "Ritmo base del pop", 90, { kick: [0, 8], snare: [4, 12], clap: [0, 2, 4, 6, 8, 10, 12, 14] }, 16),
    dembow: mkR("rd", "Dembow", 92, { kick: [0, 4, 8, 12], snare: [3, 6, 11, 14], clap: [] }, 16),
    cumbia: mkR("rc", "Cumbia (tambora)", 85, { tpalito: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12], tparche: [14] }, 16),
    corto: mkR("rn", "Patrón corto de hi-hat y caja", 80, { snare: [8], clap: [0, 4, 6, 12] }, 16),
  };
  const TYPE_GUIDE = {
    listen: { para: "Reconocer un sonido: un instrumento, una altura, un ritmo.", edad: "Todas las edades", ej: "Suena el parche → ¿Qué escuchaste? Parche / Palito / Bombo", tip: "Las opciones incorrectas deben ser sonidos parecidos, no absurdos: así el niño tiene que escuchar de verdad." },
    tf: { para: "Comprobar una idea o concepto musical.", edad: "Desde 7 años", ej: "«El parche suena más grave que el palito» → Verdadero", tip: "Úsala con sonido para que el niño compruebe escuchando, no adivinando." },
    choice: { para: "Preguntar por conocimientos: nombres, regiones, conceptos.", edad: "Desde 8 años", ej: "¿De qué región es la cumbia? Caribe / Andina / Llanos", tip: "Úsala poco: en música es mejor que la respuesta salga del oído." },
    order: { para: "Comparar varios sonidos y ordenarlos (de grave a agudo, de lento a rápido).", edad: "Desde 7 años", ej: "Ordena de grave a agudo: Do, Mi, Sol", tip: "Empieza con 3 sonidos muy distintos; para mayores, usa 4 o sonidos más cercanos." },
    match: { para: "Relacionar cada sonido con su nombre.", edad: "Desde 6 años", ej: "Bombo ↔ «Bombo», Caja ↔ «Caja», Hi-hat ↔ «Hi-hat»", tip: "Ideal para presentar timbres nuevos. Los nombres deben ser distintos entre sí." },
    odd: { para: "Discriminar auditivamente: encontrar el sonido que no encaja.", edad: "Desde 5 años", ej: "Do, Do, Sol → el diferente es el tercero", tip: "Para los pequeños, que la diferencia sea grande (grave y agudo); para los grandes, sutil." },
    complete: { para: "Reconocer un ritmo escuchando y ubicar el golpe que falta.", edad: "Desde 9 años", ej: "Suena el dembow completo; en la cuadrícula falta un golpe de caja", tip: "Quita un golpe importante (el acento o el primer tiempo) para empezar; luego uno menos evidente." },
    dictation: { para: "Escuchar un ritmo y escribirlo en la cuadrícula (dictado).", edad: "Desde 10 años", ej: "Suena el pulso de bombo → el niño marca los 4 golpes", tip: "Es la más difícil: déjala para el final y usa ritmos cortos con pocos golpes." },
  };
  const INTERACTIVE = ["order", "match", "complete", "dictation"];
  const shuffleIdx = (n) => { let a; do { a = [...Array(n).keys()].sort(() => Math.random() - 0.5); } while (n > 1 && a.every((v, i) => v === i)); return a; };
  const SPECIALS = {
    tambora: { icon: "🪘", label: "Tambora", effect: "avanza 1 casilla más" },
    estrella: { icon: "⭐", label: "Estrella", effect: "gana una estrella extra" },
    bajada: { icon: "⬇", label: "Bajada", effect: "retrocede 1 casilla" },
  };
  const SPECIAL_ORDER = ["", "tambora", "estrella", "bajada"];
  const MAXQ = 15, QUIZ_TIME = 20, CONTRA_TIME = 90;
  const FORMATS = {
    quiz: { icon: "⚡", name: "Modo puntos", desc: "Responde rápido: cada acierto suma puntos y gana estrellas.", para: "Repasar y motivar con un reto de velocidad. Funciona bien desde los 8 años." },
    path: { icon: "🦜", name: "Modo camino", desc: "Cada acierto hace avanzar al loro hasta la meta.", para: "Los más pequeños: avanzan sin presión de tiempo. Usa las casillas especiales del paso 4." },
    ruta: { icon: "🗺️", name: "Ruta por Colombia", desc: "Viaja por las regiones de Colombia y gana un sello en cada una.", para: "Conectar la música con el territorio. Ideal si tu tema habla de ritmos o instrumentos de Colombia." },
    escape: { icon: "🔐", name: "Escape musical", desc: "Cada respuesta correcta abre un candado. ¡Hay que abrirlos todos!", para: "Aprender del error: si falla, vuelve a intentar hasta acertar. Bueno para practicar." },
    contra: { icon: "⏱️", name: "Contrarreloj", desc: `¿Cuántas respuestas correctas logras en ${CONTRA_TIME} segundos?`, para: "Afianzar lo que ya saben. Mejor con preguntas cortas y para niños de 9 años en adelante." },
    memoria: { icon: "🃏", name: "Memoria de sonidos", desc: "Voltea las cartas, escucha y encuentra las parejas de sonidos iguales.", para: "Entrenar la memoria auditiva y la discriminación de timbres. Usa los sonidos de tus preguntas." },
  };
  const REGIONS = [
    { n: "Caribe", e: "🌴", r: "cumbia y vallenato" }, { n: "Pacífico", e: "🌊", r: "currulao" }, { n: "Andina", e: "⛰️", r: "bambuco" },
    { n: "Orinoquía", e: "🐎", r: "joropo" }, { n: "Amazonía", e: "🌳", r: "músicas de la selva" },
  ];
  const pathLen = (g) => Math.max(9, g.questions.filter(qReady).length + 1);
  const ANS_COLORS = ["#63e4ce", "#b6a0ff", "#ffab95", "#ffd480"];
  const GUIDE = "assets/audio/tambora-cumbia-guia.wav";

  const txt = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const blankQ = (type) => ({ type: type || "listen", text: "", sound: "", creation: null, options: type === "tf" ? ["Verdadero", "Falso"] : ["", "", ""], correct: -1, items: type === "odd" || type === "order" ? ["", "", ""] : [], pairs: type === "match" ? [{ ref: "", label: "" }, { ref: "", label: "" }, { ref: "", label: "" }] : [], rhythm: null, missing: null });
  const okRef = (r) => BANK.some((b) => b.id === r) ? r : "";
  function cleanRhythm(r) {
    const c = cleanCreation(r);
    if (!c) return null;
    const keys = Object.keys(c.pattern).filter((k) => ROW_NAMES[k]);
    if (!keys.length) return null;
    const pattern = {}; keys.forEach((k) => (pattern[k] = c.pattern[k])); c.pattern = pattern;
    return c;
  }
  const blankGame = () => ({ caso: null, title: "", story: "", objective: "", use: "", questions: [blankQ("listen")], specials: {}, formats: ["quiz", "path"] });

  function cleanCreation(c) {
    if (!c || typeof c !== "object" || typeof c.id !== "string" || !c.pattern || typeof c.pattern !== "object") return null;
    const pat = {};
    for (const [k, v] of Object.entries(c.pattern)) if (/^[a-z]{2,10}$/i.test(k) && Array.isArray(v) && v.length <= 32) pat[k] = v.map((x) => (k === "melody" ? (Number.isInteger(x) && x >= 0 && x <= 5 ? x : null) : x === true));
    return { id: txt(c.id, 8), label: txt(c.label, 80), pattern: pat, tempo: Number.isFinite(c.tempo) ? Math.min(140, Math.max(40, Math.round(c.tempo))) : 80 };
  }
  function clean(raw) {
    if (!raw || typeof raw !== "object") return null;
    const g = blankGame();
    if (raw.caso && EDADES.includes(raw.caso.edad) && TEMAS.some((t) => t.name === raw.caso.tema)) g.caso = { edad: raw.caso.edad, tema: raw.caso.tema, when: txt(raw.caso.when, 40) };
    if (Array.isArray(raw.formats)) g.formats = raw.formats.filter((f, i, a) => FORMATS[f] && a.indexOf(f) === i);
    g.title = txt(raw.title, 80); g.story = txt(raw.story, 400); g.objective = txt(raw.objective, 400); g.use = txt(raw.use, 600);
    if (Array.isArray(raw.questions)) {
      g.questions = raw.questions.slice(0, MAXQ).map((q) => {
        const type = TYPES[q && q.type] ? q.type : "choice";
        const o = blankQ(type);
        o.text = txt(q.text, 200);
        o.sound = BANK.some((b) => b.id === q.sound) ? q.sound : "";
        o.creation = cleanCreation(q.creation);
        if (type === "tf") o.options = ["Verdadero", "Falso"];
        else if (Array.isArray(q.options)) o.options = q.options.slice(0, 4).map((x) => txt(x, 80));
        while (type !== "tf" && o.options.length < 2) o.options.push("");
        o.correct = Number.isInteger(q.correct) && q.correct >= 0 && q.correct < o.options.length ? q.correct : -1;
        if (type === "order" || type === "odd") {
          o.items = (Array.isArray(q.items) ? q.items : []).slice(0, type === "odd" ? 3 : 4).map(okRef);
          while (o.items.length < 3) o.items.push("");
          o.correct = type === "odd" && Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 3 ? q.correct : type === "odd" ? -1 : o.correct;
        }
        if (type === "match") {
          o.pairs = (Array.isArray(q.pairs) ? q.pairs : []).slice(0, 4).map((x) => ({ ref: okRef(x && x.ref), label: txt(x && x.label, 40) }));
          while (o.pairs.length < 3) o.pairs.push({ ref: "", label: "" });
        }
        if (type === "complete" || type === "dictation") {
          o.rhythm = cleanRhythm(q.rhythm);
          const m = q.missing;
          o.missing = type === "complete" && o.rhythm && m && o.rhythm.pattern[m.row] && o.rhythm.pattern[m.row][m.step] === true ? { row: m.row, step: m.step } : null;
        }
        return o;
      });
      if (!g.questions.length) g.questions = [blankQ("listen")];
    }
    if (raw.specials && typeof raw.specials === "object")
      for (const [k, v] of Object.entries(raw.specials)) { const i = Number(k), t = v === "silencio" ? "estrella" : v; if (i > 0 && i < MAXQ && SPECIALS[t]) g.specials[i] = t; }
    return g;
  }
  const G = () => state.game || (state.game = blankGame());

  // --- sonido ---
  let guideEl = null, timers = [];
  function stop() {
    timers.forEach(clearTimeout); timers = [];
    if (typeof tick !== "undefined") clearInterval(tick);
    if (guideEl) { guideEl.pause(); try { guideEl.currentTime = 0; } catch (e) {} }
    if (window.TIC_CREATE) TIC_CREATE.stop();
  }
  function seq(notes, gap) { notes.forEach((n, i) => timers.push(setTimeout(() => TIC_CREATE.note(n), i * gap))); }
  function pulse(bpm, n) { for (let i = 0; i < n; i++) timers.push(setTimeout(() => TIC_CREATE.sound("kick", 1), i * 60000 / bpm)); }
  function playQ(q) {
    stop();
    if (q.rhythm) { TIC_CREATE.playPattern(q.rhythm.id, q.rhythm.pattern, q.rhythm.tempo); return; }
    if (q.creation) { TIC_CREATE.playPattern(q.creation.id, q.creation.pattern, q.creation.tempo); return; }
    const s = q.sound;
    if (!s) return;
    if (s === "guia") { if (!guideEl) guideEl = new Audio(); guideEl.src = GUIDE; guideEl.volume = Math.min(1, (state.volume ?? 65) / 100); guideEl.play().catch(() => toast("No se pudo reproducir el audio.")); return; }
    if (/^n\d$/.test(s)) { TIC_CREATE.note(Number(s[1])); return; }
    if (s === "up") return seq([0, 2, 3], 420);
    if (s === "down") return seq([3, 2, 0], 420);
    if (s === "same") return seq([2, 2, 2], 420);
    if (s === "slow") return pulse(60, 4);
    if (s === "fast") return pulse(150, 8);
    TIC_CREATE.sound(s, 1);
  }
  const hasAudio = (q) => (["order", "match", "odd"].includes(q.type) ? false : !!(q.rhythm || q.creation || q.sound));
  const refLabel = (r) => { const b = BANK.find((x) => x.id === r); return b ? b.group + " · " + b.label : "—"; };
  const playRef = (r) => r && playQ({ sound: r });
  const soundLabel = (q) => (q.rhythm ? "Ritmo · " + q.rhythm.label : q.creation ? "Mi creación · " + q.creation.label : q.sound ? (BANK.find((b) => b.id === q.sound) || {}).group + " · " + (BANK.find((b) => b.id === q.sound) || {}).label : "Sin sonido");

  // --- estado de completitud (orientación, no calificación) ---
  function qReady(q) {
    if (!q.text.trim()) return false;
    if (q.type === "order") return q.items.length >= 3 && q.items.every(Boolean);
    if (q.type === "odd") return q.items.length === 3 && q.items.every(Boolean) && q.correct >= 0;
    if (q.type === "match") return q.pairs.length >= 3 && q.pairs.every((x) => x.ref && x.label.trim()) && new Set(q.pairs.map((x) => x.label.trim().toLowerCase())).size === q.pairs.length;
    if (q.type === "complete") return !!(q.rhythm && q.missing);
    if (q.type === "dictation") return !!(q.rhythm && Object.values(q.rhythm.pattern).some((r) => r.some(Boolean)));
    if (q.type === "listen" && !hasAudio(q)) return false;
    if (q.type !== "tf" && q.options.filter((o) => o.trim()).length < 2) return false;
    return q.correct >= 0 && (q.type === "tf" || q.options[q.correct].trim());
  }
  function checklist(g) {
    const ready = g.questions.filter(qReady).length;
    return [
      { t: "Caso sorteado", ok: !!g.caso },
      { t: "Título y objetivo del juego", ok: !!(g.title.trim() && g.objective.trim()) },
      { t: `Al menos 8 preguntas completas (${ready} listas)`, ok: ready >= 8 },
      { t: "Usa al menos dos tipos de pregunta", ok: new Set(g.questions.filter(qReady).map((q) => q.type)).size >= 2 },
      { t: "Al menos 3 casillas especiales en el camino", ok: Object.keys(g.specials).filter((i) => Number(i) < pathLen(g) - 1).length >= 3 },
      { t: "Elige al menos 2 formatos de juego", ok: g.formats.length >= 2 },
      { t: "Explica cómo lo usarías en clase", ok: !!g.use.trim() },
    ];
  }

  // --- codificar para compartir ---
  function packGame(g) {
    const data = { t: g.title, s: g.story, c: g.caso, q: g.questions.filter(qReady), x: g.specials, f: g.formats };
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    let bin = ""; bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unpackGame(code) {
    try {
      const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
      const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
      const g = clean({ title: data.t, story: data.s, caso: data.c, questions: data.q, specials: data.x, formats: data.f });
      return g && g.questions.some(qReady) ? g : null;
    } catch (e) { return null; }
  }
  const shareURL = (g) => location.href.split("#")[0] + "#jugar=" + packGame(g);

  // --- editor ---
  const esc = (s) => escapeHTML(s);
  function soundSelect(q, i) {
    const groups = {};
    BANK.forEach((b) => (groups[b.group] = groups[b.group] || []).push(b));
    const mine = TIC_CREATE.creationsList();
    const cur = q.creation ? "cr:" + q.creation.id : q.sound;
    return `<select data-f="sound" data-i="${i}" aria-label="Sonido de la pregunta ${i + 1}"><option value="">${q.type === "listen" ? "Elige un sonido…" : "Sin sonido"}</option>${Object.entries(groups).map(([g, list]) => `<optgroup label="${g}">${list.map((b) => `<option value="${b.id}" ${cur === b.id ? "selected" : ""}>${b.label}</option>`).join("")}</optgroup>`).join("")}${mine.length || q.creation ? `<optgroup label="Mis creaciones (Crea tu música)">${mine.map((m) => `<option value="cr:${m.id}" ${cur === "cr:" + m.id ? "selected" : ""}>${esc(m.reto)}${m.title ? " · «" + esc(m.title) + "»" : ""}</option>`).join("")}${q.creation && !mine.some((m) => m.id === q.creation.id) ? `<option value="cr:${q.creation.id}" selected>${esc(q.creation.label)}</option>` : ""}</optgroup>` : ""}</select>`;
  }
  function refSelect(val, attrs, label) {
    const groups = {};
    BANK.filter((b) => b.id !== "guia").forEach((b) => (groups[b.group] = groups[b.group] || []).push(b));
    return `<select ${attrs} aria-label="${label}"><option value="">Elige un sonido…</option>${Object.entries(groups).map(([g, list]) => `<optgroup label="${g}">${list.map((b) => `<option value="${b.id}" ${val === b.id ? "selected" : ""}>${b.label}</option>`).join("")}</optgroup>`).join("")}</select>`;
  }
  function rhythmSelect(q, i) {
    const mine = TIC_CREATE.creationsList().filter((m) => m.type === "rhythm");
    const cur = q.rhythm ? (Object.entries(RHYTHMS).find(([, r]) => r.label === q.rhythm.label) || [])[0] || "cr:" + q.rhythm.id : "";
    return `<select data-f="rhythm" data-i="${i}" aria-label="Ritmo de la pregunta ${i + 1}"><option value="">Elige un ritmo…</option><optgroup label="Ritmos de la app">${Object.entries(RHYTHMS).map(([k, r]) => `<option value="${k}" ${cur === k ? "selected" : ""}>${r.label}</option>`).join("")}</optgroup>${mine.length ? `<optgroup label="Mis creaciones (Crea tu música)">${mine.map((m) => `<option value="cr:${m.id}" ${cur === "cr:" + m.id ? "selected" : ""}>${esc(m.reto)}${m.title ? " · «" + esc(m.title) + "»" : ""}</option>`).join("")}</optgroup>` : ""}</select>`;
  }
  function miniGrid(r, { missing, pick, user, editMissing, i } = {}) {
    const rows = Object.keys(r.pattern), steps = r.pattern[rows[0]].length;
    return `<div class="g-grid" style="--steps:${steps}">${rows.map((k) => `<div class="g-grow"><span class="g-glab">${ROW_NAMES[k]}</span>${[...Array(steps).keys()].map((st) => {
      const on = user ? !!(user[k] && user[k][st]) : r.pattern[k][st] && !(missing && missing.row === k && missing.step === st);
      const isMiss = missing && missing.row === k && missing.step === st;
      const cls = `g-gc ${st % 4 === 0 ? "beat" : ""} ${on ? "on" : ""} ${isMiss && editMissing ? "miss" : ""} ${pick && pick.row === k && pick.step === st ? "pick" : ""}`;
      const clickable = editMissing ? r.pattern[k][st] : true;
      return `<button type="button" class="${cls}" data-row="${k}" data-step="${st}" ${i !== undefined ? `data-i="${i}"` : ""} ${clickable ? "" : "disabled"} aria-label="${ROW_NAMES[k]}, paso ${st + 1}"></button>`;
    }).join("")}</div>`).join("")}<div class="g-grow g-gnums"><span class="g-glab"></span>${[...Array(steps).keys()].map((st) => `<span>${st % 4 === 0 ? (st % 16) / 4 + 1 : ""}</span>`).join("")}</div></div>`;
  }
  function typeBody(q, i) {
    const ph = { tf: "Ej.: El parche de la tambora suena más grave que el palito.", listen: "Ej.: ¿Qué instrumento escuchaste?", choice: "Ej.: ¿De qué región de Colombia es la cumbia?", order: "Ej.: Ordena los sonidos de grave a agudo.", match: "Ej.: Une cada sonido con su nombre.", odd: "Ej.: ¿Cuál sonido es diferente?", complete: "Ej.: Al ritmo le falta un golpe. ¿Dónde va?", dictation: "Ej.: Escucha y marca el ritmo en la cuadrícula." };
    const textField = `<label class="g-field">Pregunta o instrucción para el niño<input data-f="text" data-i="${i}" maxlength="200" value="${esc(q.text)}" placeholder="${ph[q.type]}"></label>`;
    if (q.type === "order") return textField + `<div class="g-list"><span class="small">Pon los sonidos <b>en el orden correcto</b>; en el juego aparecerán mezclados.</span>${q.items.map((r, j) => `<div class="g-opt"><span class="g-ord">${j + 1}º</span>${refSelect(r, `data-f="item" data-i="${i}" data-j="${j}"`, `Sonido ${j + 1}`)}<button type="button" class="secondary g-mini" data-act="playref" data-ref="${r}" ${r ? "" : "disabled"}>▶</button>${q.items.length > 3 ? `<button type="button" class="ghost g-mini" data-act="delitem" data-i="${i}" data-j="${j}" aria-label="Quitar">✕</button>` : ""}</div>`).join("")}${q.items.length < 4 ? `<button type="button" class="ghost g-mini" data-act="additem" data-i="${i}">+ Sonido</button>` : ""}</div>`;
    if (q.type === "odd") return textField + `<div class="g-list"><span class="small">Elige tres sonidos y marca el círculo del que es <b>diferente</b>.</span>${q.items.map((r, j) => `<div class="g-opt"><label class="g-correct"><input type="radio" name="g-correct-${i}" data-f="correct" data-i="${i}" value="${j}" ${q.correct === j ? "checked" : ""}><span class="sr-only">Este es el diferente</span></label>${refSelect(r, `data-f="item" data-i="${i}" data-j="${j}"`, `Sonido ${j + 1}`)}<button type="button" class="secondary g-mini" data-act="playref" data-ref="${r}" ${r ? "" : "disabled"}>▶</button></div>`).join("")}</div>`;
    if (q.type === "match") return textField + `<div class="g-list"><span class="small">Cada sonido con su nombre. En el juego, los nombres aparecerán mezclados.</span>${q.pairs.map((x, j) => `<div class="g-opt">${refSelect(x.ref, `data-f="pref" data-i="${i}" data-j="${j}"`, `Sonido de la pareja ${j + 1}`)}<button type="button" class="secondary g-mini" data-act="playref" data-ref="${x.ref}" ${x.ref ? "" : "disabled"}>▶</button><span aria-hidden="true">↔</span><input data-f="plabel" data-i="${i}" data-j="${j}" maxlength="40" value="${esc(x.label)}" placeholder="Nombre"> ${q.pairs.length > 3 ? `<button type="button" class="ghost g-mini" data-act="delpair" data-i="${i}" data-j="${j}" aria-label="Quitar pareja">✕</button>` : ""}</div>`).join("")}${q.pairs.length < 4 ? `<button type="button" class="ghost g-mini" data-act="addpair" data-i="${i}">+ Pareja</button>` : ""}</div>`;
    if (q.type === "complete" || q.type === "dictation") return textField + `<div class="g-sound">${rhythmSelect(q, i)}<button type="button" class="secondary g-mini" data-act="play" data-i="${i}" ${q.rhythm ? "" : "disabled"}>▶ Probar</button></div>${q.rhythm ? (q.type === "complete" ? `<p class="small">Toca el golpe que quieres <b>quitar</b>: el niño escuchará el ritmo completo y tendrá que ponerlo.</p>${miniGrid(q.rhythm, { missing: q.missing, editMissing: true, i })}` : `<p class="small">El niño escuchará este ritmo y deberá marcarlo en una cuadrícula vacía.</p>${miniGrid(q.rhythm, {})}`) : ""}`;
    const opts = q.options.map((o, j) => `<div class="g-opt"><label class="g-correct" title="Marcar como correcta"><input type="radio" name="g-correct-${i}" data-f="correct" data-i="${i}" value="${j}" ${q.correct === j ? "checked" : ""}><span class="sr-only">Respuesta correcta</span></label>${q.type === "tf" ? `<span class="g-tf">${o}</span>` : `<input data-f="opt" data-i="${i}" data-j="${j}" maxlength="80" value="${esc(o)}" placeholder="Opción ${j + 1}">${q.options.length > 2 ? `<button type="button" class="ghost g-mini" data-act="delopt" data-i="${i}" data-j="${j}" aria-label="Quitar opción ${j + 1}">✕</button>` : ""}`}</div>`).join("");
    return textField + `<div class="g-sound">${soundSelect(q, i)}<button type="button" class="secondary g-mini" data-act="play" data-i="${i}" ${hasAudio(q) ? "" : "disabled"}>▶ Probar</button></div><div class="g-opts"><span class="small">Marca el círculo de la respuesta correcta.</span>${opts}${q.type !== "tf" && q.options.length < 4 ? `<button type="button" class="ghost g-mini" data-act="addopt" data-i="${i}">+ Opción</button>` : ""}</div>`;
  }
  function qCard(q, i, n) {
    const tg = TYPE_GUIDE[q.type];
    return `<article class="g-q ${qReady(q) ? "ready" : ""}" data-q="${i}"><div class="g-q-head"><span class="g-num">${i + 1}</span><select data-f="type" data-i="${i}" aria-label="Tipo de la pregunta ${i + 1}">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${q.type === k ? "selected" : ""}>${t.icon} ${t.label}</option>`).join("")}</select><span class="g-q-state">${qReady(q) ? "Lista" : "Incompleta"}</span><div class="g-q-tools"><button type="button" class="ghost g-mini" data-act="up" data-i="${i}" ${i ? "" : "disabled"} aria-label="Subir pregunta">↑</button><button type="button" class="ghost g-mini" data-act="down" data-i="${i}" ${i < n - 1 ? "" : "disabled"} aria-label="Bajar pregunta">↓</button><button type="button" class="ghost g-mini" data-act="del" data-i="${i}" aria-label="Eliminar pregunta">✕</button></div></div>
<details class="g-tguide"><summary>💡 Para qué sirve este tipo · ${tg.edad}</summary><p><b>Sirve para:</b> ${tg.para}</p><p><b>Ejemplo:</b> ${tg.ej}</p><p><b>Consejo:</b> ${tg.tip}</p></details>
${typeBody(q, i)}</article>`;
  }
  function boardMarkup(g, opts = {}) {
    const n = opts.len || pathLen(g);
    const cells = [...Array(n).keys()].map((i) => {
      const sp = i > 0 && i < n - 1 ? g.specials[i] : "";
      const label = i === 0 ? "Salida" : i === n - 1 ? "Meta" : SPECIALS[sp] ? SPECIALS[sp].label : "";
      const tag = opts.edit && i > 0 && i < n - 1 ? "button" : "div";
      return `<${tag} ${tag === "button" ? `type="button" data-cell="${i}"` : ""} class="g-cell ${sp ? "sp-" + sp : ""} ${i === 0 ? "start" : ""} ${i === n - 1 ? "goal" : ""} ${opts.pos === i ? "here" : ""}" aria-label="Casilla ${i + 1}${label ? ": " + label : ""}"><span class="g-cn">${i + 1}</span><span class="g-ci">${opts.pos === i ? "🦜" : i === 0 ? "🚩" : i === n - 1 ? "🏆" : SPECIALS[sp] ? SPECIALS[sp].icon : ""}</span>${label ? `<span class="g-cl">${label}</span>` : ""}</${tag}>`;
    });
    return `<div class="g-board">${cells.join("")}</div>`;
  }
  function editor() {
    const g = G();
    const cl = checklist(g);
    return `<div class="eyebrow"><span class="status-dot"></span> DISEÑA · PRUEBA · COMPARTE</div><div class="hero create-hero"><div><h1 id="game-title" tabindex="-1">Crea tu<br><em>juego.</em></h1><p class="lead">Diseña un juego musical para estudiantes de colegio, con los sonidos de la app. Te toca un caso al azar: edad y tema. Las preguntas, las respuestas y el camino los decides tú.</p></div><div class="hero-art g-art" aria-hidden="true">${boardMarkup({ questions: [], specials: { 2: "tambora", 4: "estrella", 6: "bajada" } }, { len: 9, pos: 3 })}</div></div>
<section class="panel g-step"><div class="panel-label"><b>01</b> TU CASO</div><details class="g-howto"><summary>¿Cómo lo hago?</summary><p>Tu caso te dice <b>para quién</b> diseñas (la edad) y <b>qué</b> van a aprender (el tema). Todo el juego debe responder a eso: el vocabulario, la dificultad y los sonidos.</p></details>${g.caso ? `<div class="g-caso"><div><span>Edad</span><b>${g.caso.edad}</b></div><div><span>Tema</span><b>${g.caso.tema}</b></div><div><span>Juego</span><b>Tú eliges los formatos</b></div></div><p class="small">Sonidos que encajan con el tema: ${TEMAS.find((t) => t.name === g.caso.tema).hint}.</p><button type="button" class="ghost" id="g-resort">Volver a sortear</button>` : `<p>Toca el botón y la app te asigna una edad y un tema. Así cada juego es distinto.</p><button type="button" id="g-sort">🎲 Sortear mi caso</button>`}</section>
<section class="panel g-step"><div class="panel-label"><b>02</b> TU JUEGO</div><details class="g-howto"><summary>¿Cómo lo hago?</summary><p>Escribe un <b>objetivo musical concreto</b>, que se pueda observar: «Reconocer si un sonido es grave o agudo», no «Aprender música». Una historia corta (un personaje, una misión) motiva a los niños.</p></details><label>Tu nombre <span class="optional">· quien diseña el juego</span><input id="g-author" maxlength="80" value="${esc(state.profile?.name || "")}" placeholder="Nombre y apellido"></label><div class="form-columns"><label>Título del juego<input id="g-title" maxlength="80" value="${esc(g.title)}" placeholder="Ej.: El viaje de la tambora"></label><label>Historia o personaje <span class="optional">· opcional</span><input id="g-story" maxlength="400" value="${esc(g.story)}" placeholder="Ej.: Ayuda a la tambora a llegar al carnaval"></label></div><label>Objetivo musical<textarea id="g-objective" maxlength="400" rows="2" placeholder="¿Qué debe aprender o reconocer el niño al jugar?">${esc(g.objective)}</textarea></label></section>
<section class="panel g-step"><div class="panel-label"><b>03</b> TUS PREGUNTAS <span class="small">· ordénalas de fácil a difícil</span></div><details class="g-howto"><summary>¿Cómo lo hago?</summary><p>1. Empieza con preguntas fáciles para que el niño gane confianza. 2. Mezcla tipos: primero <b>escuchar y reconocer</b>, luego <b>comparar y ordenar</b>, al final <b>completar o escribir</b> (dictado). 3. Que la mayoría se respondan <b>escuchando</b>, no recordando datos. 4. Abre «💡 Para qué sirve» en cada pregunta para ver ejemplos y consejos. 5. Prueba cada sonido con ▶ antes de seguir.</p></details><div id="g-questions">${g.questions.map((q, i) => qCard(q, i, g.questions.length)).join("")}</div>${g.questions.length < MAXQ ? `<button type="button" id="g-addq" class="secondary">+ Agregar pregunta</button>` : `<p class="small">Llegaste al máximo de ${MAXQ} preguntas.</p>`}</section>
<section class="panel g-step"><div class="panel-label"><b>04</b> EL CAMINO</div><details class="g-howto"><summary>¿Cómo lo hago?</summary><p>Las casillas especiales hacen el juego más emocionante. Pon la tambora (premio) después de preguntas difíciles y la bajada lejos del inicio, para que nadie se desanime al principio.</p></details><p class="small">En el modo camino, el personaje avanza una casilla por cada respuesta correcta. El camino tiene una casilla por pregunta. Toca una casilla para cambiarla: normal → 🪘 Tambora (avanza 1 más) → ⭐ Estrella (estrella extra) → ⬇ Bajada (retrocede 1).</p><div id="g-board-edit">${boardMarkup(g, { edit: true })}</div></section>
<section class="panel g-step"><div class="panel-label"><b>05</b> FORMATOS DE JUEGO</div><details class="g-howto"><summary>¿Cómo lo hago?</summary><p>Con las mismas preguntas, cada formato se juega distinto. Elige los que mejor sirvan a la edad y al tema de tu caso: el niño escogerá entre los que tú actives. Lee «Sirve para» en cada uno.</p></details><div class="g-formats" id="g-formats">${Object.entries(FORMATS).map(([k, f]) => `<label class="g-format ${g.formats.includes(k) ? "on" : ""}"><input type="checkbox" data-format="${k}" ${g.formats.includes(k) ? "checked" : ""}><span class="g-fi">${f.icon}</span><b>${f.name}</b><span>${f.desc}</span><small><b>Sirve para:</b> ${f.para}</small></label>`).join("")}</div></section>
<section class="panel g-step"><div class="panel-label"><b>06</b> CÓMO LO USARÍAS</div><details class="g-howto"><summary>¿Cómo lo hago?</summary><p>Piensa como profesor: ¿lo usarías al inicio para explorar, en medio para practicar o al final para repasar? ¿Individual, en parejas, en casa? ¿Qué harías después con los resultados?</p></details><label>¿En qué momento de la clase lo usarías y cómo lo organizarías?<textarea id="g-use" maxlength="600" rows="3" placeholder="Ej.: Al final de la clase, por equipos de 5, proyectado en el tablero…">${esc(g.use)}</textarea></label></section>
<section class="panel g-step"><div class="panel-label"><b>07</b> PRUEBA Y ENTREGA</div><details class="g-howto"><summary>¿Cómo lo hago?</summary><p>Juega tu juego completo en los dos modos, como si fueras un niño de esa edad. Si una pregunta es confusa o un sonido no se distingue, corrígela. Luego descarga la ficha y entrégala.</p></details><ul class="g-check" id="g-check">${cl.map((x) => `<li class="${x.ok ? "ok" : ""}"><span aria-hidden="true">${x.ok ? "✓" : "○"}</span>${x.t}</li>`).join("")}</ul><p class="small">Esta lista solo te ayuda a no olvidar nada; quien evalúa es tu profesor.</p><div class="actions"><button type="button" id="g-play">▶ Probar el juego</button><button type="button" class="secondary" id="g-copy">Copiar enlace del juego</button><button type="button" class="secondary" id="g-pdf">Descargar ficha (PDF)</button></div><p class="small">Entrega a tu profesor la ficha en PDF; el enlace va dentro de la ficha.</p></section>`;
  }
  function refreshChecks() {
    const be = $("#g-board-edit");
    if (be && be.querySelectorAll(".g-cell").length !== pathLen(G())) be.innerHTML = boardMarkup(G(), { edit: true });
    const el = $("#g-check");
    if (el) el.innerHTML = checklist(G()).map((x) => `<li class="${x.ok ? "ok" : ""}"><span aria-hidden="true">${x.ok ? "✓" : "○"}</span>${x.t}</li>`).join("");
  }
  function rerenderQuestions() {
    const g = G();
    $("#g-questions").innerHTML = g.questions.map((q, i) => qCard(q, i, g.questions.length)).join("");
    refreshChecks();
  }
  function bindEditor() {
    const g = G();
    const sortIt = () => {
      g.caso = { edad: EDADES[Math.floor(Math.random() * EDADES.length)], tema: TEMAS[Math.floor(Math.random() * TEMAS.length)].name, when: new Date().toLocaleString("es-CO") };
      save(); render("juego");
    };
    $("#g-sort")?.addEventListener("click", sortIt);
    $("#g-resort")?.addEventListener("click", () => { if (window.confirm("¿Sortear otro caso? Tu profesor verá la fecha del nuevo sorteo.")) sortIt(); });
    $("#g-author").addEventListener("input", (ev) => { state.profile.name = ev.target.value; save(); });
    [["g-title", "title"], ["g-story", "story"], ["g-objective", "objective"], ["g-use", "use"]].forEach(([id, k]) => $("#" + id).addEventListener("input", (ev) => { g[k] = ev.target.value; save(); refreshChecks(); }));
    const box = $("#g-questions");
    const markCard = (i) => {
      const card = box.querySelector(`[data-q="${i}"]`); if (!card) return;
      const ok = qReady(g.questions[i]); card.classList.toggle("ready", ok); card.querySelector(".g-q-state").textContent = ok ? "Lista" : "Incompleta";
      const pb = card.querySelector('[data-act="play"]'); if (pb) pb.disabled = !hasAudio(g.questions[i]) && !g.questions[i].rhythm;
    };
    box.addEventListener("input", (ev) => {
      const t = ev.target, i = Number(t.dataset.i), q = g.questions[i]; if (!q) return;
      if (t.dataset.f === "text") q.text = t.value;
      if (t.dataset.f === "opt") q.options[Number(t.dataset.j)] = t.value;
      if (t.dataset.f === "plabel") q.pairs[Number(t.dataset.j)].label = t.value;
      save(); markCard(i); refreshChecks();
    });
    box.addEventListener("change", (ev) => {
      const t = ev.target, i = Number(t.dataset.i), q = g.questions[i]; if (!q) return;
      if (t.dataset.f === "type") {
        const nq = blankQ(t.value); nq.text = q.text;
        if (["listen", "choice", "tf"].includes(t.value)) { nq.sound = q.sound; nq.creation = q.creation; }
        if (["listen", "choice"].includes(t.value) && ["listen", "choice"].includes(q.type)) { nq.options = q.options; nq.correct = q.correct; }
        if (["complete", "dictation"].includes(t.value)) nq.rhythm = q.rhythm;
        g.questions[i] = nq; save(); rerenderQuestions(); return;
      }
      if (t.dataset.f === "sound") {
        if (t.value.startsWith("cr:")) {
          const m = TIC_CREATE.creationsList().find((x) => x.id === t.value.slice(3));
          if (m) { q.creation = { id: m.id, label: m.reto + (m.title ? " · «" + m.title + "»" : ""), pattern: m.pattern, tempo: m.tempo }; q.sound = ""; }
        } else { q.sound = t.value; q.creation = null; }
      }
      if (t.dataset.f === "correct") q.correct = Number(t.value);
      if (t.dataset.f === "item") { q.items[Number(t.dataset.j)] = t.value; save(); rerenderQuestions(); return; }
      if (t.dataset.f === "pref") { q.pairs[Number(t.dataset.j)].ref = t.value; save(); rerenderQuestions(); return; }
      if (t.dataset.f === "rhythm") {
        if (t.value.startsWith("cr:")) { const m = TIC_CREATE.creationsList().find((x) => x.id === t.value.slice(3)); q.rhythm = m ? cleanRhythm({ id: m.id, label: m.reto + (m.title ? " · «" + m.title + "»" : ""), pattern: m.pattern, tempo: m.tempo }) : null; }
        else q.rhythm = RHYTHMS[t.value] ? JSON.parse(JSON.stringify(RHYTHMS[t.value])) : null;
        q.missing = null; save(); rerenderQuestions(); return;
      }
      save(); markCard(i); refreshChecks();
    });
    box.addEventListener("click", (ev) => {
      const cell = ev.target.closest(".g-gc[data-i]");
      if (cell) {
        const q = g.questions[Number(cell.dataset.i)];
        if (q && q.type === "complete" && q.rhythm.pattern[cell.dataset.row][Number(cell.dataset.step)]) { q.missing = { row: cell.dataset.row, step: Number(cell.dataset.step) }; save(); rerenderQuestions(); }
        return;
      }
      const b = ev.target.closest("[data-act]"); if (!b) return;
      const i = Number(b.dataset.i), q = g.questions[i];
      const act = b.dataset.act;
      if (act === "playref") return playRef(b.dataset.ref);
      if (act === "play") return playQ(q);
      if (act === "additem" && q.items.length < 4) q.items.push("");
      if (act === "delitem") q.items.splice(Number(b.dataset.j), 1);
      if (act === "addpair" && q.pairs.length < 4) q.pairs.push({ ref: "", label: "" });
      if (act === "delpair") q.pairs.splice(Number(b.dataset.j), 1);
      if (act === "up" && i > 0) [g.questions[i - 1], g.questions[i]] = [g.questions[i], g.questions[i - 1]];
      if (act === "down" && i < g.questions.length - 1) [g.questions[i + 1], g.questions[i]] = [g.questions[i], g.questions[i + 1]];
      if (act === "del") { if ((q.text.trim() || q.items.some(Boolean) || q.rhythm || q.options.some((o) => o.trim() && q.type !== "tf")) && !window.confirm("¿Eliminar esta pregunta?")) return; g.questions.splice(i, 1); if (!g.questions.length) g.questions.push(blankQ("listen")); }
      if (act === "addopt" && q.options.length < 4) q.options.push("");
      if (act === "delopt") { const j = Number(b.dataset.j); q.options.splice(j, 1); if (q.correct === j) q.correct = -1; else if (q.correct > j) q.correct--; }
      save(); rerenderQuestions();
    });
    $("#g-addq")?.addEventListener("click", () => { g.questions.push(blankQ("listen")); save(); render("juego"); setTimeout(() => { const last = $$(".g-q"); last[last.length - 1]?.scrollIntoView({ behavior: "smooth", block: "center" }); }, 50); });
    $("#g-board-edit").addEventListener("click", (ev) => {
      const c = ev.target.closest("[data-cell]"); if (!c) return;
      const i = Number(c.dataset.cell), next = SPECIAL_ORDER[(SPECIAL_ORDER.indexOf(g.specials[i] || "") + 1) % SPECIAL_ORDER.length];
      if (next) g.specials[i] = next; else delete g.specials[i];
      save(); $("#g-board-edit").innerHTML = boardMarkup(g, { edit: true }); refreshChecks();
    });
    $("#g-formats").addEventListener("change", (ev) => {
      const k = ev.target.dataset.format; if (!k) return;
      if (ev.target.checked) { if (!g.formats.includes(k)) g.formats.push(k); } else g.formats = g.formats.filter((x) => x !== k);
      ev.target.closest(".g-format").classList.toggle("on", ev.target.checked);
      save(); refreshChecks();
    });
    $("#g-play").addEventListener("click", () => {
      if (!g.questions.some(qReady)) { toast("Completa al menos una pregunta para probar el juego."); return; }
      navigate("jugar");
    });
    $("#g-copy").addEventListener("click", async () => {
      if (!g.questions.some(qReady)) { toast("Completa al menos una pregunta antes de compartir."); return; }
      const url = shareURL(g);
      try { await navigator.clipboard.writeText(url); toast("Enlace copiado. Quien lo abra puede jugar tu juego."); }
      catch (e) { window.prompt("Copia este enlace:", url); }
    });
    $("#g-pdf").addEventListener("click", () => { try { fichaPDF(g); } catch (e) { toast("No se pudo crear el PDF en este navegador."); } });
  }

  // --- ficha PDF ---
  function fichaPDF(g) {
    if (!window.jspdf?.jsPDF || !window.TIC_PDF_FONT) throw Error("sin pdf");
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4", compress: true });
    doc.addFileToVFS("NotoSans.ttf", window.TIC_PDF_FONT); doc.addFont("NotoSans.ttf", "NotoSans", "normal"); doc.setFont("NotoSans");
    let y = 18; const L = 16, W = 178;
    const room = (h) => { if (y + h > 282) { doc.addPage(); y = 18; } };
    const para = (t, { size = 10, ink = [37, 50, 69], gap = 3, indent = 0, mono = false } = {}) => {
      doc.setFont(mono ? "courier" : "NotoSans"); doc.setFontSize(size); doc.setTextColor(...ink);
      const lines = doc.splitTextToSize(String(t), W - indent);
      lines.forEach((l) => { room(size * 0.5); doc.text(l, L + indent, y + size * 0.35); y += size * 0.45; });
      y += gap; doc.setFont("NotoSans");
    };
    const head = (t) => { room(14); y += 2; para(t, { size: 13, ink: [20, 75, 83], gap: 2 }); doc.setDrawColor(200, 215, 222); doc.line(L, y - 1, L + W, y - 1); y += 3; };
    para("TIC · Crea tu juego · Ficha del juego", { size: 9, ink: [110, 120, 135], gap: 1 });
    para(g.title.trim() || "Juego sin título", { size: 18, ink: [15, 30, 50], gap: 2 });
    para("Diseñado por: " + (state.profile?.name?.trim() || "—") + "    ·    Fecha: " + new Date().toLocaleDateString("es-CO"), { size: 10 });
    head("Caso asignado");
    para(g.caso ? `Edad: ${g.caso.edad}    ·    Tema: ${g.caso.tema}    ·    Formatos: ${g.formats.map((f) => FORMATS[f].name).join(", ") || "—"}\nSorteado: ${g.caso.when || "—"}` : "Sin caso sorteado.");
    head("Propósito");
    if (g.story.trim()) para("Historia: " + g.story.trim());
    para("Objetivo musical: " + (g.objective.trim() || "—"));
    para("Cómo lo usaría en clase: " + (g.use.trim() || "—"));
    head("Preguntas (en orden de dificultad)");
    g.questions.forEach((q, i) => {
      room(20);
      para(`${i + 1}. [${TYPES[q.type].label}] ${q.text.trim() || "(sin texto)"}`, { size: 10.5, ink: [15, 30, 50], gap: 1 });
      const sub = { size: 9.5, gap: 0.5, indent: 5 };
      if (q.type === "order") q.items.forEach((r, j) => para(`${j + 1}º ${refLabel(r)}`, sub));
      else if (q.type === "odd") q.items.forEach((r, j) => para(`${refLabel(r)}${j === q.correct ? "  (el diferente)" : ""}`, { ...sub, ink: j === q.correct ? [20, 110, 90] : [37, 50, 69] }));
      else if (q.type === "match") q.pairs.forEach((x) => para(`${refLabel(x.ref)}  →  ${x.label.trim() || "—"}`, sub));
      else if (q.type === "complete" || q.type === "dictation") {
        para("Ritmo: " + (q.rhythm ? q.rhythm.label + " · " + q.rhythm.tempo + " ppm" : "—"), sub);
        if (q.rhythm) Object.entries(q.rhythm.pattern).forEach(([k, row]) => para((ROW_NAMES[k] + "       ").slice(0, 7) + "|" + row.map((v, st) => (st && st % 4 === 0 ? "|" : "") + (q.type === "complete" && q.missing && q.missing.row === k && q.missing.step === st ? "?" : v ? "X" : ".")).join("") + "|", { ...sub, size: 8.5, mono: true }));
        if (q.type === "complete" && q.missing) para(`Golpe que falta: ${ROW_NAMES[q.missing.row]}, paso ${q.missing.step + 1}`, { ...sub, ink: [20, 110, 90] });
      } else {
      para("Sonido: " + soundLabel(q), { size: 9, ink: [90, 100, 115], gap: 1, indent: 5 });
      q.options.forEach((o, j) => { if (q.type === "tf" || o.trim()) para((j === q.correct ? "• " : "   ") + (q.type === "tf" ? o : o.trim()) + (j === q.correct ? "  (correcta)" : ""), { size: 9.5, gap: 0.5, indent: 5, ink: j === q.correct ? [20, 110, 90] : [37, 50, 69] }); });
      }
      if (!qReady(q)) para("Pregunta incompleta: no aparece en el juego.", { size: 8.5, ink: [170, 80, 60], indent: 5, gap: 1 });
      y += 2;
    });
    head("Camino de casillas");
    const sp = Object.entries(g.specials).sort((a, b) => a[0] - b[0]);
    para(sp.filter(([i]) => Number(i) < pathLen(g) - 1).length ? sp.filter(([i]) => Number(i) < pathLen(g) - 1).map(([i, v]) => `Casilla ${Number(i) + 1}: ${SPECIALS[v].label} (${SPECIALS[v].effect})`).join("\n") : "Sin casillas especiales.");
    head("Enlace para jugar");
    const url = shareURL(g);
    doc.setFontSize(8); doc.setTextColor(20, 75, 83);
    const ul = doc.splitTextToSize(url, W); room(ul.length * 3.6 + 4);
    doc.textWithLink(ul[0], L, y + 2.8, { url }); y += 3.6; ul.slice(1).forEach((l) => { doc.text(l, L, y + 2.8); y += 3.6; });
    const name = "TIC-juego-" + ((g.title || "sin-titulo").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "sin-titulo") + ".pdf";
    doc.save(name);
    toast("Ficha descargada.");
  }

  // --- modo juego (individual) ---
  let play = null, tick = null;
  function setup(g, shared) {
    return `<div class="exercise-top">${shared ? "<span></span>" : '<a class="back-link" href="#juego">← Volver al editor</a>'}<span class="pill">Juego musical</span></div><div class="g-play-head"><div class="eyebrow">${g.caso ? esc(g.caso.edad + " · " + g.caso.tema) : "JUEGO MUSICAL"}</div><h1 id="game-title" tabindex="-1">${esc(g.title.trim() || "Juego musical")}</h1>${g.story.trim() ? `<p class="lead">${esc(g.story.trim())}</p>` : ""}</div>
<div class="g-modes">${(g.formats.length ? g.formats : ["quiz", "path"]).map((k) => `<button type="button" class="g-mode" data-mode="${k}"><span class="g-mode-i">${FORMATS[k].icon}</span><b>${FORMATS[k].name}</b><span>${FORMATS[k].desc}</span></button>`).join("")}</div><p class="small" style="text-align:center">${g.questions.filter(qReady).length} preguntas · usa audífonos o sube el volumen.</p>`;
  }
  function bindSetup(g, shared) {
    $$("[data-mode]").forEach((b) => b.addEventListener("click", () => {
      play = { g, shared, mode: b.dataset.mode, qs: g.questions.filter(qReady), qi: 0, score: 0, right: 0, stars: 0, pos: 0, answered: false, log: [], tries: 0, regions: REGIONS.map(() => ({ right: 0, total: 0 })) };
      if (play.mode === "memoria") return drawMemory();
      if (play.mode === "contra") { play.end = Date.now() + CONTRA_TIME * 1000; play.order = shuffleIdx(play.qs.length); }
      drawQ();
    }));
  }
  function header(p) {
    if (p.mode === "quiz") return `<div class="g-hud"><span>Pregunta <b>${p.qi + 1}</b> de ${p.qs.length}</span><span>⚡ <b id="g-score">${p.score}</b> puntos</span><span class="g-timer" id="g-timer">${limitOf(p.qs[p.qi])}</span></div><div class="g-bar"><i id="g-bar" style="width:100%"></i></div>`;
    if (p.mode === "ruta") return rutaHud(p);
    if (p.mode === "escape") return `<div class="g-hud"><span>Candado <b>${p.qi + 1}</b> de ${p.qs.length}</span><span>Intentos: <b>${p.tries}</b></span></div><div class="g-locks">${p.qs.map((_, k) => `<span class="${k < p.qi ? "open" : k === p.qi ? "now" : ""}">${k < p.qi ? "🔓" : "🔒"}</span>`).join("")}</div>`;
    if (p.mode === "contra") return `<div class="g-hud"><span>✅ <b id="g-count">${p.right}</b> correctas</span><span class="g-timer" id="g-timer">${Math.ceil((p.end - Date.now()) / 1000)}</span></div><div class="g-bar"><i id="g-bar" style="width:${Math.max(0, (p.end - Date.now()) / 10 / CONTRA_TIME)}%"></i></div>`;
    return pathHud(p) + boardMarkup(p.g, { pos: p.pos });
  }
  const regionOf = (p, i) => Math.min(REGIONS.length - 1, Math.floor((i * REGIONS.length) / p.qs.length));
  const rutaHud = (p) => `<div class="g-hud"><span>Pregunta <b>${p.qi + 1}</b> de ${p.qs.length}</span><span>Sellos: <b>${p.regions.filter((r) => r.total && r.right * 2 >= r.total).length}</b> de ${REGIONS.length}</span></div><div class="g-ruta">${REGIONS.map((r, k) => { const st = p.regions[k], cur = regionOf(p, p.qi) === k, done = st.total && !p.qs.some((_, i) => regionOf(p, i) === k && i >= p.qi + (p.answered ? 1 : 0)); return `<div class="g-reg ${cur ? "now" : ""} ${done ? (st.right * 2 >= st.total ? "won" : "done") : ""}"><span class="g-re">${r.e}</span><b>${r.n}</b><small>${r.r}</small><span class="g-stamp">${done ? (st.right * 2 >= st.total ? "🏅 Sello" : "Sin sello") : cur ? "Aquí estás" : "🔒"}</span></div>`; }).join("")}</div>`;
  const pathHud = (p) => `<div class="g-hud"><span>Pregunta <b>${p.qi + 1}</b> de ${p.qs.length}</span><span>⭐ <b>${p.stars}</b></span><span>Casilla <b>${p.pos + 1}</b> de ${pathLen(p.g)}</span></div>`;
  const limitOf = (q) => (INTERACTIVE.includes(q.type) ? 45 : QUIZ_TIME);
  const LET = "ABCD";
  function qBody(q, p) {
    if (q.type === "odd") return `<div class="g-cards">${q.items.map((r, k) => `<div class="g-card"><button type="button" class="secondary g-listen" data-ref="${r}">▶ Sonido ${k + 1}</button><button type="button" class="g-ans" data-ans="${k}" style="--c:${ANS_COLORS[k]}">Este es diferente</button></div>`).join("")}</div>`;
    if (q.type === "order") {
      p.cur = { sel: [], mix: shuffleIdx(q.items.length) };
      return `<div class="g-cards">${p.cur.mix.map((orig, k) => `<div class="g-card"><button type="button" class="secondary g-listen" data-ref="${q.items[orig]}">▶ Sonido ${LET[k]}</button><button type="button" class="g-ans" data-pick="${k}" style="--c:${ANS_COLORS[k]}">Elegir ${LET[k]}</button></div>`).join("")}</div><div class="g-slots" id="g-slots"></div><div class="actions"><button type="button" class="ghost" id="g-clear">Borrar</button><button type="button" id="g-check-ans" disabled>Comprobar</button></div>`;
    }
    if (q.type === "match") {
      p.cur = { mix: shuffleIdx(q.pairs.length), pairs: {}, active: null };
      return `<div class="g-match"><div class="g-mcol">${q.pairs.map((x, k) => `<div class="g-mrow"><button type="button" class="secondary g-listen" data-ref="${x.ref}">▶</button><button type="button" class="g-ans g-msound" data-snd="${k}" style="--c:${ANS_COLORS[k]}">Sonido ${k + 1}</button></div>`).join("")}</div><div class="g-mcol">${p.cur.mix.map((orig) => `<button type="button" class="g-ans g-mlabel" data-lab="${orig}">${esc(q.pairs[orig].label)}</button>`).join("")}</div></div><p class="small">Toca un sonido y luego su nombre.</p><div class="actions"><button type="button" class="ghost" id="g-clear">Borrar</button><button type="button" id="g-check-ans" disabled>Comprobar</button></div>`;
    }
    if (q.type === "complete") { p.cur = { pick: null }; return `<div id="g-gridbox">${miniGrid(q.rhythm, { missing: q.missing })}</div><p class="small">Toca el cuadro donde falta el golpe.</p><div class="actions"><button type="button" id="g-check-ans" disabled>Comprobar</button></div>`; }
    if (q.type === "dictation") {
      p.cur = { user: Object.fromEntries(Object.keys(q.rhythm.pattern).map((k) => [k, q.rhythm.pattern[k].map(() => false)])) };
      return `<div id="g-gridbox">${miniGrid(q.rhythm, { user: p.cur.user })}</div><div class="actions"><button type="button" class="secondary" id="g-mine">▶ Escuchar lo que armé</button><button type="button" class="ghost" id="g-clear">Borrar</button><button type="button" id="g-check-ans">Comprobar</button></div>`;
    }
    return `<div class="g-answers">${q.options.map((o, j) => (o.trim() || q.type === "tf") ? `<button type="button" class="g-ans" data-ans="${j}" style="--c:${ANS_COLORS[j]}">${esc(o)}</button>` : "").join("")}</div>`;
  }
  function bindBody(q, p) {
    $$(".g-card .g-listen, .g-mrow .g-listen").forEach((b) => b.addEventListener("click", () => playRef(b.dataset.ref)));
    $$("[data-ans]").forEach((b) => b.addEventListener("click", () => answer(Number(b.dataset.ans))));
    const chk = $("#g-check-ans");
    if (q.type === "order") {
      const draw = () => { $("#g-slots").innerHTML = q.items.map((_, k) => `<span class="g-slot">${k + 1}º ${p.cur.sel[k] !== undefined ? "<b>" + LET[p.cur.sel[k]] + "</b>" : "…"}</span>`).join(""); chk.disabled = p.cur.sel.length < q.items.length; $$("[data-pick]").forEach((b) => (b.disabled = p.cur.sel.includes(Number(b.dataset.pick)))); };
      $$("[data-pick]").forEach((b) => b.addEventListener("click", () => { if (p.cur.sel.length < q.items.length) p.cur.sel.push(Number(b.dataset.pick)); draw(); }));
      $("#g-clear").addEventListener("click", () => { p.cur.sel = []; draw(); });
      chk.addEventListener("click", () => {
        const ok = p.cur.sel.every((k, pos) => q.items[p.cur.mix[k]] === q.items[pos]);
        resolve(ok, ok ? "" : `El orden era: ${q.items.map((_, pos) => LET[p.cur.mix.indexOf(pos)]).join(" → ")}.`);
      });
      draw();
    }
    if (q.type === "match") {
      const draw = () => {
        $$(".g-msound").forEach((b) => { const k = Number(b.dataset.snd); b.classList.toggle("active", p.cur.active === k); b.textContent = "Sonido " + (k + 1) + (p.cur.pairs[k] !== undefined ? " → " + q.pairs[p.cur.pairs[k]].label : ""); });
        $$(".g-mlabel").forEach((b) => b.classList.toggle("used", Object.values(p.cur.pairs).includes(Number(b.dataset.lab))));
        chk.disabled = Object.keys(p.cur.pairs).length < q.pairs.length;
      };
      $$(".g-msound").forEach((b) => b.addEventListener("click", () => { p.cur.active = Number(b.dataset.snd); playRef(q.pairs[p.cur.active].ref); draw(); }));
      $$(".g-mlabel").forEach((b) => b.addEventListener("click", () => {
        if (p.cur.active === null) { toast("Primero toca un sonido."); return; }
        const lab = Number(b.dataset.lab);
        for (const [k, v] of Object.entries(p.cur.pairs)) if (v === lab) delete p.cur.pairs[k];
        p.cur.pairs[p.cur.active] = lab; p.cur.active = null; draw();
      }));
      $("#g-clear").addEventListener("click", () => { p.cur.pairs = {}; p.cur.active = null; draw(); });
      chk.addEventListener("click", () => {
        const ok = q.pairs.every((x, k) => q.pairs[p.cur.pairs[k]] && q.pairs[p.cur.pairs[k]].label.trim().toLowerCase() === x.label.trim().toLowerCase());
        resolve(ok, ok ? "" : "Las parejas eran: " + q.pairs.map((x, k) => `Sonido ${k + 1} → ${esc(x.label)}`).join(" · ") + ".");
      });
      draw();
    }
    if (q.type === "complete") {
      $("#g-gridbox").addEventListener("click", (ev) => {
        const c = ev.target.closest(".g-gc"); if (!c || c.classList.contains("on") || p.answered) return;
        p.cur.pick = { row: c.dataset.row, step: Number(c.dataset.step) };
        $("#g-gridbox").innerHTML = miniGrid(q.rhythm, { missing: q.missing, pick: p.cur.pick }); chk.disabled = false;
      });
      chk.addEventListener("click", () => {
        const ok = p.cur.pick && p.cur.pick.row === q.missing.row && p.cur.pick.step === q.missing.step;
        $("#g-gridbox").innerHTML = miniGrid(q.rhythm, { missing: q.missing, pick: p.cur.pick, editMissing: true });
        resolve(!!ok, ok ? "" : `Faltaba un golpe de ${ROW_NAMES[q.missing.row].toLowerCase()} (marcado en la cuadrícula).`);
      });
    }
    if (q.type === "dictation") {
      $("#g-gridbox").addEventListener("click", (ev) => {
        const c = ev.target.closest(".g-gc"); if (!c || p.answered) return;
        const r = c.dataset.row, st = Number(c.dataset.step); p.cur.user[r][st] = !p.cur.user[r][st];
        c.classList.toggle("on", p.cur.user[r][st]);
        if (p.cur.user[r][st]) TIC_CREATE.sound(r, 1);
      });
      $("#g-mine").addEventListener("click", () => TIC_CREATE.playPattern(q.rhythm.id, p.cur.user, q.rhythm.tempo));
      $("#g-clear").addEventListener("click", () => { Object.values(p.cur.user).forEach((row) => row.fill(false)); $("#g-gridbox").innerHTML = miniGrid(q.rhythm, { user: p.cur.user }); });
      chk.addEventListener("click", () => {
        const ok = Object.keys(q.rhythm.pattern).every((k) => q.rhythm.pattern[k].every((v, st) => v === p.cur.user[k][st]));
        resolve(ok, ok ? "" : `Así era el ritmo:<div class="g-solution">${miniGrid(q.rhythm, {})}</div>`);
      });
    }
  }
  const curQ = (p) => (p.mode === "contra" ? p.qs[p.order[p.qi % p.qs.length]] : p.qs[p.qi]);
  function drawQ() {
    const p = play, q = curQ(p);
    clearInterval(tick);
    $("#game-view").innerHTML = `<div class="g-solo">${header(p)}<section class="panel g-qcard"><div class="small">${TYPES[q.type].icon} ${TYPES[q.type].label}</div><h2 id="game-title" tabindex="-1">${esc(q.text)}</h2>${hasAudio(q) ? `<button type="button" id="g-listen" class="secondary g-listen">▶ Escuchar</button>` : ""}${qBody(q, p)}<div id="g-msg" class="g-msg" role="status"></div><div id="g-nextbox"></div></section></div>`;
    $("#g-listen")?.addEventListener("click", () => playQ(q));
    bindBody(q, p);
    if (hasAudio(q)) setTimeout(() => playQ(q), 350);
    if (p.mode === "contra") {
      tick = setInterval(() => {
        const left = Math.max(0, (p.end - Date.now()) / 1000);
        const el = $("#g-timer"); if (!el) return clearInterval(tick);
        el.textContent = Math.ceil(left); $("#g-bar").style.width = (left / CONTRA_TIME) * 100 + "%";
        if (left <= 0) { clearInterval(tick); stop(); finish(); }
      }, 200);
    }
    if (p.mode === "quiz") {
      p.t0 = Date.now();
      const lim = limitOf(q);
      tick = setInterval(() => {
        const left = Math.max(0, lim - (Date.now() - p.t0) / 1000);
        const el = $("#g-timer"); if (!el) return clearInterval(tick);
        el.textContent = Math.ceil(left); $("#g-bar").style.width = (left / lim) * 100 + "%";
        if (left <= 0) { clearInterval(tick); if (INTERACTIVE.includes(q.type)) resolve(false, "", true); else answer(-1); }
      }, 200);
    }
  }
  function answer(j) {
    const p = play, q = curQ(p);
    if (p.answered) return;
    const ok = j === q.correct;
    $$("[data-ans]").forEach((b) => { const k = Number(b.dataset.ans); b.disabled = true; if (k === q.correct) b.classList.add("right"); else if (k === j) b.classList.add("wrong"); });
    const reveal = ok ? "" : q.type === "odd" ? `El diferente era el sonido ${q.correct + 1}.` : `La respuesta era: «${esc(q.options[q.correct])}».`;
    resolve(ok, reveal, j < 0);
  }
  function resolve(ok, reveal, timeout) {
    const p = play, q = curQ(p);
    if (p.answered) return;
    p.answered = true; clearInterval(tick); stop();
    $$(".g-qcard button:not(.g-listen):not(#g-listen)").forEach((b) => (b.disabled = true));
    let msg = ok ? '<b class="g-ok">¡Correcto!</b>' : timeout ? '<b class="g-no">¡Se acabó el tiempo!</b>' : '<b class="g-no">Esta vez no.</b>';
    if (!ok && reveal) msg += " " + reveal;
    if (p.mode === "quiz" && ok) {
      const lim = limitOf(q), pts = 500 + Math.round(500 * Math.max(0, 1 - (Date.now() - p.t0) / 1000 / lim));
      p.score += pts; msg += ` +${pts} puntos`;
    }
    if (ok) p.right++;
    if (p.mode === "path" && ok) {
      const n = pathLen(p.g);
      p.pos = Math.min(n - 1, p.pos + 1);
      const sp = p.g.specials[p.pos];
      if (p.pos < n - 1 && sp === "tambora") { p.pos = Math.min(n - 1, p.pos + 1); msg += " 🪘 ¡Tambora! Avanzas una más."; }
      if (p.pos < n - 1 && sp === "estrella") { p.stars++; msg += " ⭐ ¡Ganaste una estrella!"; }
      if (p.pos < n - 1 && sp === "bajada") { p.pos = Math.max(0, p.pos - 1); msg += " ⬇ Bajada: retrocedes una."; }
    }
    p.log.push({ q: q.text, ok });
    p.tries++;
    if (p.mode === "ruta") { const r = p.regions[regionOf(p, p.qi)]; r.total++; if (ok) r.right++; }
    if (p.mode === "contra") $("#g-count").textContent = p.right;
    $("#g-msg").innerHTML = msg;
    if (p.mode === "ruta") { const hd = $(".g-solo .g-hud"); if (hd) hd.remove(); const ru = $(".g-solo .g-ruta"); if (ru) ru.outerHTML = rutaHud(p); }
    if (p.mode === "contra") {
      if (Date.now() < p.end) setTimeout(() => { if (play === p && Date.now() < p.end) { p.qi++; p.answered = false; drawQ(); } }, ok ? 700 : 1600);
      return;
    }
    if (p.mode === "escape" && !ok) {
      $("#g-nextbox").innerHTML = `<button type="button" id="g-next" class="teacher-toggle">🔒 Intentar de nuevo</button>`;
      $("#g-next").addEventListener("click", () => { p.answered = false; drawQ(); });
      $("#g-next").focus();
      return;
    }
    if (p.mode === "path") { const bd = $(".g-solo > .g-board"); if (bd) bd.outerHTML = boardMarkup(p.g, { pos: p.pos }); const hd = $(".g-solo .g-hud"); if (hd) hd.outerHTML = pathHud(p); }
    if (p.mode === "quiz") $("#g-score").textContent = p.score;
    const last = p.qi >= p.qs.length - 1 || (p.mode === "path" && p.pos >= pathLen(p.g) - 1);
    $("#g-nextbox").innerHTML = `<button type="button" id="g-next" class="teacher-toggle">${last ? "Ver resultado →" : p.mode === "escape" ? "🔓 Siguiente candado →" : "Siguiente pregunta →"}</button>`;
    $("#g-next").addEventListener("click", () => { if (last) return finish(); p.qi++; p.answered = false; drawQ(); });
    $("#g-next").focus();
  }
  const resetPlay = (p) => Object.assign(p, { qi: 0, score: 0, right: 0, stars: 0, pos: 0, answered: false, log: [], tries: 0, regions: REGIONS.map(() => ({ right: 0, total: 0 })), end: Date.now() + CONTRA_TIME * 1000, order: shuffleIdx(p.qs.length) });
  function endScreen(p, { icon, title, lead, stars, extra = "" }) {
    $("#game-view").innerHTML = `<div class="g-win"><div class="g-trophy" aria-hidden="true">${icon}</div><h1 id="game-title" tabindex="-1">${title}</h1><p class="lead">${lead}</p><div class="g-stars" aria-label="${stars} estrellas">${"⭐".repeat(stars) || "✨"}</div>${extra}${p.log.length ? `<ul class="g-review">${p.log.map((x) => `<li class="${x.ok ? "ok" : ""}"><span aria-hidden="true">${x.ok ? "✓" : "○"}</span>${esc(x.q)}</li>`).join("")}</ul>` : ""}<div class="actions" style="justify-content:center"><button type="button" id="g-again">Jugar otra vez</button><button type="button" class="secondary" id="g-other">Cambiar de formato</button></div></div>`;
    $("#g-again").addEventListener("click", () => { resetPlay(p); if (p.mode === "memoria") drawMemory(); else drawQ(); });
    $("#g-other").addEventListener("click", () => { $("#game-view").innerHTML = setup(p.g, p.shared); bindSetup(p.g, p.shared); });
    $("#game-title").focus();
  }
  function finish() {
    const p = play; clearInterval(tick);
    const n = p.qs.length, pct = p.log.length ? p.right / p.log.length : 0;
    if (p.mode === "quiz") return endScreen(p, { icon: "⚡", title: "¡Terminaste!", lead: `${p.right} de ${p.log.length} respuestas correctas · ${p.score} puntos`, stars: pct >= 0.9 ? 3 : pct >= 0.6 ? 2 : pct > 0 ? 1 : 0 });
    if (p.mode === "path") { const goal = p.pos >= pathLen(p.g) - 1; return endScreen(p, { icon: "🦜", title: goal ? "¡El loro llegó a la meta! 🏆" : "¡Buen viaje!", lead: `${p.right} de ${p.log.length} respuestas correctas`, stars: p.stars + (goal ? 1 : 0), extra: boardMarkup(p.g, { pos: p.pos }) }); }
    if (p.mode === "ruta") { const won = p.regions.filter((r) => r.total && r.right * 2 >= r.total).length; return endScreen(p, { icon: "🗺️", title: won === REGIONS.length ? "¡Recorriste toda Colombia!" : "¡Terminaste el viaje!", lead: `Ganaste ${won} de ${REGIONS.length} sellos · ${p.right} de ${p.log.length} correctas`, stars: won >= 5 ? 3 : won >= 3 ? 2 : won > 0 ? 1 : 0, extra: `<div class="g-ruta">${REGIONS.map((r, k) => `<div class="g-reg ${p.regions[k].total && p.regions[k].right * 2 >= p.regions[k].total ? "won" : "done"}"><span class="g-re">${r.e}</span><b>${r.n}</b><span class="g-stamp">${p.regions[k].total && p.regions[k].right * 2 >= p.regions[k].total ? "🏅 Sello" : "Sin sello"}</span></div>`).join("")}</div>` }); }
    if (p.mode === "escape") return endScreen(p, { icon: "🔓", title: "¡Escapaste!", lead: `Abriste los ${n} candados en ${p.tries} intentos`, stars: p.tries <= n ? 3 : p.tries <= n * 1.5 ? 2 : 1 });
    if (p.mode === "contra") return endScreen(p, { icon: "⏱️", title: "¡Se acabó el tiempo!", lead: `${p.right} respuestas correctas en ${CONTRA_TIME} segundos`, stars: p.right >= n ? 3 : p.right >= n / 2 ? 2 : p.right > 0 ? 1 : 0 });
  }
  // --- memoria de sonidos ---
  function memoryRefs(g) {
    const refs = [];
    const add = (r) => { if (r && r !== "guia" && BANK.some((b) => b.id === r) && !refs.includes(r)) refs.push(r); };
    g.questions.filter(qReady).forEach((q) => { add(q.sound); (q.items || []).forEach(add); (q.pairs || []).forEach((x) => add(x.ref)); });
    ["kick", "snare", "clap", "tparche", "tpalito", "n0", "n5"].forEach((r) => refs.length < 4 && add(r));
    return refs.slice(0, 6);
  }
  function drawMemory() {
    const p = play;
    const refs = memoryRefs(p.g);
    const deck = [...refs, ...refs].map((r, k) => ({ r, k })).sort(() => Math.random() - 0.5);
    p.mem = { deck, open: [], done: [], moves: 0, lock: false };
    const cardsHTML = () => p.mem.deck.map((c, k) => { const done = p.mem.done.includes(c.r), open = p.mem.open.includes(k); const b = BANK.find((x) => x.id === c.r); return `<button type="button" class="g-mcard ${done ? "done" : open ? "open" : ""}" data-card="${k}" ${done ? "disabled" : ""} aria-label="${done ? b.label : "Carta " + (k + 1)}">${done ? `<span>${b.label}</span>` : open ? "<span>♪</span>" : "<span>?</span>"}</button>`; }).join("");
    const draw = () => {
      $("#game-view").innerHTML = `<div class="g-solo"><div class="g-hud"><span>Parejas: <b>${p.mem.done.length}</b> de ${refs.length}</span><span>Movimientos: <b>${p.mem.moves}</b></span></div><section class="panel g-qcard"><h2 id="game-title" tabindex="-1">Encuentra los sonidos iguales</h2><p class="small">Toca una carta para escucharla. Luego busca la que suena igual.</p><div class="g-mgrid">${cardsHTML()}</div></section></div>`;
      $$(".g-mcard").forEach((b) => b.addEventListener("click", () => flip(Number(b.dataset.card))));
    };
    const flip = (k) => {
      const m = p.mem; if (m.lock || m.open.includes(k)) return;
      playRef(m.deck[k].r); m.open.push(k); draw();
      if (m.open.length === 2) {
        m.moves++; m.lock = true;
        const [a, b] = m.open;
        setTimeout(() => {
          if (m.deck[a].r === m.deck[b].r) m.done.push(m.deck[a].r);
          m.open = []; m.lock = false;
          if (m.done.length === refs.length) { const pr = refs.length; return endScreen(p, { icon: "🃏", title: "¡Encontraste todas las parejas!", lead: `${pr} parejas en ${m.moves} movimientos`, stars: m.moves <= pr + 2 ? 3 : m.moves <= pr * 2 ? 2 : 1 }); }
          draw();
        }, 1100);
      }
    };
    draw();
  }

  // --- rutas ---
  function render(hash) {
    stop();
    const view = $("#game-view");
    if (hash === "juego") { view.innerHTML = editor(); bindEditor(); return; }
    let g = null, shared = false;
    if (hash.startsWith("jugar=")) { g = unpackGame(hash.slice(6)); shared = true; }
    else if (hash === "jugar") { const own = G(); g = own.questions.some(qReady) ? own : null; }
    clearInterval(tick);
    if (!g) { view.innerHTML = `<div class="empty"><h1 id="game-title" tabindex="-1">No se pudo abrir el juego</h1><p>El enlace está incompleto o el juego todavía no tiene preguntas listas.</p><a class="button" href="#juego">Ir a Crea tu juego</a></div>`; return; }
    play = null;
    view.innerHTML = setup(g, shared);
    bindSetup(g, shared);
  }
  const valid = (hash) => hash === "juego" || hash === "jugar" || hash.startsWith("jugar=");
  window.TIC_GAME = { clean, render, valid, stop };
})();
