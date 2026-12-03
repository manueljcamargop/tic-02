"use strict";
// TIC · Crea tu juego. Editor de juegos musicales (Camino de casillas) con recursos propios de la app.
// El universitario sortea un caso, crea las preguntas y comparte el juego por enlace. Sin servidor.
(function () {
  const EDADES = ["5 a 7 años", "8 a 10 años", "11 a 13 años", "14 a 15 años"];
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
  };
  const SPECIALS = {
    tambora: { icon: "🪘", label: "Tambora", effect: "avanza 1 casilla más" },
    estrella: { icon: "⭐", label: "Estrella", effect: "gana una estrella extra" },
    bajada: { icon: "⬇", label: "Bajada", effect: "retrocede 1 casilla" },
  };
  const SPECIAL_ORDER = ["", "tambora", "estrella", "bajada"];
  const MAXQ = 15, QUIZ_TIME = 20;
  const pathLen = (g) => Math.max(9, g.questions.filter(qReady).length + 1);
  const ANS_COLORS = ["#63e4ce", "#b6a0ff", "#ffab95", "#ffd480"];
  const GUIDE = "assets/audio/tambora-cumbia-guia.wav";

  const txt = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const blankQ = (type) => ({ type: type || "listen", text: "", sound: "", creation: null, options: type === "tf" ? ["Verdadero", "Falso"] : ["", "", ""], correct: -1 });
  const blankGame = () => ({ caso: null, title: "", story: "", objective: "", use: "", questions: [blankQ("listen")], specials: {} });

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
  const hasAudio = (q) => !!(q.creation || q.sound);
  const soundLabel = (q) => (q.creation ? "Mi creación · " + q.creation.label : q.sound ? (BANK.find((b) => b.id === q.sound) || {}).group + " · " + (BANK.find((b) => b.id === q.sound) || {}).label : "Sin sonido");

  // --- estado de completitud (orientación, no calificación) ---
  function qReady(q) {
    if (!q.text.trim()) return false;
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
      { t: "Explica cómo lo usarías en clase", ok: !!g.use.trim() },
    ];
  }

  // --- codificar para compartir ---
  function packGame(g) {
    const data = { t: g.title, s: g.story, c: g.caso, q: g.questions.filter(qReady), x: g.specials };
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    let bin = ""; bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unpackGame(code) {
    try {
      const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
      const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
      const g = clean({ title: data.t, story: data.s, caso: data.c, questions: data.q, specials: data.x });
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
  function qCard(q, i, n) {
    const opts = q.options.map((o, j) => `<div class="g-opt"><label class="g-correct" title="Marcar como correcta"><input type="radio" name="g-correct-${i}" data-f="correct" data-i="${i}" value="${j}" ${q.correct === j ? "checked" : ""}><span class="sr-only">Respuesta correcta</span></label>${q.type === "tf" ? `<span class="g-tf">${o}</span>` : `<input data-f="opt" data-i="${i}" data-j="${j}" maxlength="80" value="${esc(o)}" placeholder="Opción ${j + 1}">${q.options.length > 2 ? `<button type="button" class="ghost g-mini" data-act="delopt" data-i="${i}" data-j="${j}" aria-label="Quitar opción ${j + 1}">✕</button>` : ""}`}</div>`).join("");
    return `<article class="g-q ${qReady(q) ? "ready" : ""}" data-q="${i}"><div class="g-q-head"><span class="g-num">${i + 1}</span><select data-f="type" data-i="${i}" aria-label="Tipo de la pregunta ${i + 1}">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${q.type === k ? "selected" : ""}>${t.icon} ${t.label}</option>`).join("")}</select><span class="g-q-state">${qReady(q) ? "Lista" : "Incompleta"}</span><div class="g-q-tools"><button type="button" class="ghost g-mini" data-act="up" data-i="${i}" ${i ? "" : "disabled"} aria-label="Subir pregunta">↑</button><button type="button" class="ghost g-mini" data-act="down" data-i="${i}" ${i < n - 1 ? "" : "disabled"} aria-label="Bajar pregunta">↓</button><button type="button" class="ghost g-mini" data-act="del" data-i="${i}" aria-label="Eliminar pregunta">✕</button></div></div>
<label class="g-field">Pregunta<input data-f="text" data-i="${i}" maxlength="200" value="${esc(q.text)}" placeholder="${q.type === "tf" ? "Ej.: El parche de la tambora suena más grave que el palito." : q.type === "listen" ? "Ej.: ¿Qué instrumento escuchaste?" : "Ej.: ¿De qué región de Colombia es la cumbia?"}"></label>
<div class="g-sound">${soundSelect(q, i)}<button type="button" class="secondary g-mini" data-act="play" data-i="${i}" ${hasAudio(q) ? "" : "disabled"}>▶ Probar</button></div>
<div class="g-opts"><span class="small">Marca el círculo de la respuesta correcta.</span>${opts}${q.type !== "tf" && q.options.length < 4 ? `<button type="button" class="ghost g-mini" data-act="addopt" data-i="${i}">+ Opción</button>` : ""}</div></article>`;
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
<section class="panel g-step"><div class="panel-label"><b>01</b> TU CASO</div>${g.caso ? `<div class="g-caso"><div><span>Edad</span><b>${g.caso.edad}</b></div><div><span>Tema</span><b>${g.caso.tema}</b></div><div><span>Modos de juego</span><b>Puntos y camino</b></div></div><p class="small">Sonidos que encajan con el tema: ${TEMAS.find((t) => t.name === g.caso.tema).hint}.</p><button type="button" class="ghost" id="g-resort">Volver a sortear</button>` : `<p>Toca el botón y la app te asigna una edad y un tema. Así cada juego es distinto.</p><button type="button" id="g-sort">🎲 Sortear mi caso</button>`}</section>
<section class="panel g-step"><div class="panel-label"><b>02</b> TU JUEGO</div><label>Tu nombre <span class="optional">· quien diseña el juego</span><input id="g-author" maxlength="80" value="${esc(state.profile?.name || "")}" placeholder="Nombre y apellido"></label><div class="form-columns"><label>Título del juego<input id="g-title" maxlength="80" value="${esc(g.title)}" placeholder="Ej.: El viaje de la tambora"></label><label>Historia o personaje <span class="optional">· opcional</span><input id="g-story" maxlength="400" value="${esc(g.story)}" placeholder="Ej.: Ayuda a la tambora a llegar al carnaval"></label></div><label>Objetivo musical<textarea id="g-objective" maxlength="400" rows="2" placeholder="¿Qué debe aprender o reconocer el niño al jugar?">${esc(g.objective)}</textarea></label></section>
<section class="panel g-step"><div class="panel-label"><b>03</b> TUS PREGUNTAS <span class="small">· ordénalas de fácil a difícil</span></div><div id="g-questions">${g.questions.map((q, i) => qCard(q, i, g.questions.length)).join("")}</div>${g.questions.length < MAXQ ? `<button type="button" id="g-addq" class="secondary">+ Agregar pregunta</button>` : `<p class="small">Llegaste al máximo de ${MAXQ} preguntas.</p>`}</section>
<section class="panel g-step"><div class="panel-label"><b>04</b> EL CAMINO</div><p class="small">En el modo camino, el personaje avanza una casilla por cada respuesta correcta. El camino tiene una casilla por pregunta. Toca una casilla para cambiarla: normal → 🪘 Tambora (avanza 1 más) → ⭐ Estrella (estrella extra) → ⬇ Bajada (retrocede 1).</p><div id="g-board-edit">${boardMarkup(g, { edit: true })}</div></section>
<section class="panel g-step"><div class="panel-label"><b>05</b> CÓMO LO USARÍAS</div><label>¿En qué momento de la clase lo usarías y cómo lo organizarías?<textarea id="g-use" maxlength="600" rows="3" placeholder="Ej.: Al final de la clase, por equipos de 5, proyectado en el tablero…">${esc(g.use)}</textarea></label></section>
<section class="panel g-step"><div class="panel-label"><b>06</b> PRUEBA Y ENTREGA</div><ul class="g-check" id="g-check">${cl.map((x) => `<li class="${x.ok ? "ok" : ""}"><span aria-hidden="true">${x.ok ? "✓" : "○"}</span>${x.t}</li>`).join("")}</ul><p class="small">Esta lista solo te ayuda a no olvidar nada; quien evalúa es tu profesor.</p><div class="actions"><button type="button" id="g-play">▶ Probar el juego</button><button type="button" class="secondary" id="g-copy">Copiar enlace del juego</button><button type="button" class="secondary" id="g-pdf">Descargar ficha (PDF)</button></div><p class="small">Entrega a tu profesor la ficha en PDF; el enlace va dentro de la ficha.</p></section>`;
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
      card.querySelector('[data-act="play"]').disabled = !hasAudio(g.questions[i]);
    };
    box.addEventListener("input", (ev) => {
      const t = ev.target, i = Number(t.dataset.i), q = g.questions[i]; if (!q) return;
      if (t.dataset.f === "text") q.text = t.value;
      if (t.dataset.f === "opt") q.options[Number(t.dataset.j)] = t.value;
      save(); markCard(i); refreshChecks();
    });
    box.addEventListener("change", (ev) => {
      const t = ev.target, i = Number(t.dataset.i), q = g.questions[i]; if (!q) return;
      if (t.dataset.f === "type") {
        const nq = blankQ(t.value); nq.text = q.text; nq.sound = q.sound; nq.creation = q.creation;
        if (t.value !== "tf" && q.type !== "tf") { nq.options = q.options; nq.correct = q.correct; }
        g.questions[i] = nq; save(); rerenderQuestions(); return;
      }
      if (t.dataset.f === "sound") {
        if (t.value.startsWith("cr:")) {
          const m = TIC_CREATE.creationsList().find((x) => x.id === t.value.slice(3));
          if (m) { q.creation = { id: m.id, label: m.reto + (m.title ? " · «" + m.title + "»" : ""), pattern: m.pattern, tempo: m.tempo }; q.sound = ""; }
        } else { q.sound = t.value; q.creation = null; }
      }
      if (t.dataset.f === "correct") q.correct = Number(t.value);
      save(); markCard(i); refreshChecks();
    });
    box.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-act]"); if (!b) return;
      const i = Number(b.dataset.i), q = g.questions[i];
      const act = b.dataset.act;
      if (act === "play") return playQ(q);
      if (act === "up" && i > 0) [g.questions[i - 1], g.questions[i]] = [g.questions[i], g.questions[i - 1]];
      if (act === "down" && i < g.questions.length - 1) [g.questions[i + 1], g.questions[i]] = [g.questions[i], g.questions[i + 1]];
      if (act === "del") { if ((q.text.trim() || q.options.some((o) => o.trim() && q.type !== "tf")) && !window.confirm("¿Eliminar esta pregunta?")) return; g.questions.splice(i, 1); if (!g.questions.length) g.questions.push(blankQ("listen")); }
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
    const para = (t, { size = 10, ink = [37, 50, 69], gap = 3, indent = 0 } = {}) => {
      doc.setFontSize(size); doc.setTextColor(...ink);
      const lines = doc.splitTextToSize(String(t), W - indent);
      lines.forEach((l) => { room(size * 0.5); doc.text(l, L + indent, y + size * 0.35); y += size * 0.45; });
      y += gap;
    };
    const head = (t) => { room(14); y += 2; para(t, { size: 13, ink: [20, 75, 83], gap: 2 }); doc.setDrawColor(200, 215, 222); doc.line(L, y - 1, L + W, y - 1); y += 3; };
    para("TIC · Crea tu juego · Ficha del juego", { size: 9, ink: [110, 120, 135], gap: 1 });
    para(g.title.trim() || "Juego sin título", { size: 18, ink: [15, 30, 50], gap: 2 });
    para("Diseñado por: " + (state.profile?.name?.trim() || "—") + "    ·    Fecha: " + new Date().toLocaleDateString("es-CO"), { size: 10 });
    head("Caso asignado");
    para(g.caso ? `Edad: ${g.caso.edad}    ·    Tema: ${g.caso.tema}    ·    Modos: preguntas con puntos y camino\nSorteado: ${g.caso.when || "—"}` : "Sin caso sorteado.");
    head("Propósito");
    if (g.story.trim()) para("Historia: " + g.story.trim());
    para("Objetivo musical: " + (g.objective.trim() || "—"));
    para("Cómo lo usaría en clase: " + (g.use.trim() || "—"));
    head("Preguntas (en orden de dificultad)");
    g.questions.forEach((q, i) => {
      room(20);
      para(`${i + 1}. [${TYPES[q.type].label}] ${q.text.trim() || "(sin texto)"}`, { size: 10.5, ink: [15, 30, 50], gap: 1 });
      para("Sonido: " + soundLabel(q), { size: 9, ink: [90, 100, 115], gap: 1, indent: 5 });
      q.options.forEach((o, j) => { if (q.type === "tf" || o.trim()) para((j === q.correct ? "• " : "   ") + (q.type === "tf" ? o : o.trim()) + (j === q.correct ? "  (correcta)" : ""), { size: 9.5, gap: 0.5, indent: 5, ink: j === q.correct ? [20, 110, 90] : [37, 50, 69] }); });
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
<div class="g-modes"><button type="button" class="g-mode" data-mode="quiz"><span class="g-mode-i">⚡</span><b>Modo puntos</b><span>Responde rápido: cada acierto suma puntos y gana estrellas.</span></button><button type="button" class="g-mode" data-mode="path"><span class="g-mode-i">🦜</span><b>Modo camino</b><span>Cada acierto hace avanzar al loro hasta la meta.</span></button></div><p class="small" style="text-align:center">${g.questions.filter(qReady).length} preguntas · usa audífonos o sube el volumen.</p>`;
  }
  function bindSetup(g, shared) {
    $$("[data-mode]").forEach((b) => b.addEventListener("click", () => {
      play = { g, shared, mode: b.dataset.mode, qs: g.questions.filter(qReady), qi: 0, score: 0, right: 0, stars: 0, pos: 0, answered: false, log: [] };
      drawQ();
    }));
  }
  function header(p) {
    if (p.mode === "quiz") return `<div class="g-hud"><span>Pregunta <b>${p.qi + 1}</b> de ${p.qs.length}</span><span>⚡ <b id="g-score">${p.score}</b> puntos</span><span class="g-timer" id="g-timer">${QUIZ_TIME}</span></div><div class="g-bar"><i id="g-bar" style="width:100%"></i></div>`;
    return pathHud(p) + boardMarkup(p.g, { pos: p.pos });
  }
  const pathHud = (p) => `<div class="g-hud"><span>Pregunta <b>${p.qi + 1}</b> de ${p.qs.length}</span><span>⭐ <b>${p.stars}</b></span><span>Casilla <b>${p.pos + 1}</b> de ${pathLen(p.g)}</span></div>`;
  function drawQ() {
    const p = play, q = p.qs[p.qi];
    clearInterval(tick);
    $("#game-view").innerHTML = `<div class="g-solo">${header(p)}<section class="panel g-qcard"><div class="small">${TYPES[q.type].icon} ${TYPES[q.type].label}</div><h2 id="game-title" tabindex="-1">${esc(q.text)}</h2>${hasAudio(q) ? `<button type="button" id="g-listen" class="secondary g-listen">▶ Escuchar</button>` : ""}<div class="g-answers">${q.options.map((o, j) => (o.trim() || q.type === "tf") ? `<button type="button" class="g-ans" data-ans="${j}" style="--c:${ANS_COLORS[j]}">${esc(o)}</button>` : "").join("")}</div><div id="g-msg" class="g-msg" role="status"></div><div id="g-nextbox"></div></section></div>`;
    $("#g-listen")?.addEventListener("click", () => playQ(q));
    $$(".g-ans").forEach((b) => b.addEventListener("click", () => answer(Number(b.dataset.ans))));
    if (hasAudio(q)) setTimeout(() => playQ(q), 350);
    if (p.mode === "quiz") {
      p.t0 = Date.now();
      tick = setInterval(() => {
        const left = Math.max(0, QUIZ_TIME - (Date.now() - p.t0) / 1000);
        const el = $("#g-timer"); if (!el) return clearInterval(tick);
        el.textContent = Math.ceil(left); $("#g-bar").style.width = (left / QUIZ_TIME) * 100 + "%";
        if (left <= 0) { clearInterval(tick); answer(-1); }
      }, 200);
    }
  }
  function answer(j) {
    const p = play, q = p.qs[p.qi];
    if (p.answered) return;
    p.answered = true; clearInterval(tick); stop();
    const ok = j === q.correct;
    let msg = ok ? '<b class="g-ok">¡Correcto!</b>' : j < 0 ? '<b class="g-no">¡Se acabó el tiempo!</b>' : '<b class="g-no">Esta vez no.</b>';
    if (!ok) msg += ` La respuesta era: «${esc(q.options[q.correct])}».`;
    if (p.mode === "quiz" && ok) {
      const pts = 500 + Math.round(500 * Math.max(0, 1 - (Date.now() - p.t0) / 1000 / QUIZ_TIME));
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
    $$(".g-ans").forEach((b) => { const k = Number(b.dataset.ans); b.disabled = true; if (k === q.correct) b.classList.add("right"); else if (k === j) b.classList.add("wrong"); });
    $("#g-msg").innerHTML = msg;
    if (p.mode === "path") { const bd = $(".g-solo .g-board"); if (bd) bd.outerHTML = boardMarkup(p.g, { pos: p.pos }); const hd = $(".g-solo .g-hud"); if (hd) hd.outerHTML = pathHud(p); }
    if (p.mode === "quiz") $("#g-score").textContent = p.score;
    const last = p.qi >= p.qs.length - 1 || (p.mode === "path" && p.pos >= pathLen(p.g) - 1);
    $("#g-nextbox").innerHTML = `<button type="button" id="g-next" class="teacher-toggle">${last ? "Ver resultado →" : "Siguiente pregunta →"}</button>`;
    $("#g-next").addEventListener("click", () => { if (last) return finish(); p.qi++; p.answered = false; drawQ(); });
    $("#g-next").focus();
  }
  function finish() {
    const p = play, total = p.qs.length, pct = p.right / total;
    const stars = p.mode === "quiz" ? (pct >= 0.9 ? 3 : pct >= 0.6 ? 2 : pct > 0 ? 1 : 0) : p.stars + (p.pos >= pathLen(p.g) - 1 ? 1 : 0);
    const title = p.mode === "path" ? (p.pos >= pathLen(p.g) - 1 ? "¡El loro llegó a la meta! 🏆" : "¡Buen viaje!") : "¡Terminaste!";
    $("#game-view").innerHTML = `<div class="g-win"><div class="g-trophy" aria-hidden="true">${p.mode === "path" ? "🦜" : "⚡"}</div><h1 id="game-title" tabindex="-1">${title}</h1><p class="lead">${p.right} de ${p.log.length} respuestas correctas${p.mode === "quiz" ? ` · ${p.score} puntos` : ""}</p><div class="g-stars" aria-label="${stars} estrellas">${"⭐".repeat(stars) || "✨"}</div>${p.mode === "path" ? boardMarkup(p.g, { pos: p.pos }) : ""}<ul class="g-review">${p.log.map((x) => `<li class="${x.ok ? "ok" : ""}"><span aria-hidden="true">${x.ok ? "✓" : "○"}</span>${esc(x.q)}</li>`).join("")}</ul><div class="actions" style="justify-content:center"><button type="button" id="g-again">Jugar otra vez</button><button type="button" class="secondary" id="g-other">Cambiar de modo</button></div></div>`;
    $("#g-again").addEventListener("click", () => { Object.assign(p, { qi: 0, score: 0, right: 0, stars: 0, pos: 0, answered: false, log: [] }); drawQ(); });
    $("#g-other").addEventListener("click", () => { $("#game-view").innerHTML = setup(p.g, p.shared); bindSetup(p.g, p.shared); });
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
