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
    tambora: { icon: "🪘", label: "Tambora", effect: "avanza 2 casillas más" },
    silencio: { icon: "🤫", label: "Silencio", effect: "pierde el próximo turno" },
    bajada: { icon: "⬇", label: "Bajada", effect: "retrocede 2 casillas" },
  };
  const SPECIAL_ORDER = ["", "tambora", "silencio", "bajada"];
  const BOARD = 16, MAXQ = 15;
  const TEAM_COLORS = ["#63e4ce", "#b6a0ff", "#ffab95", "#ffd480"];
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
      for (const [k, v] of Object.entries(raw.specials)) { const i = Number(k); if (i > 0 && i < BOARD - 1 && SPECIALS[v]) g.specials[i] = v; }
    return g;
  }
  const G = () => state.game || (state.game = blankGame());

  // --- sonido ---
  let guideEl = null, timers = [];
  function stop() {
    timers.forEach(clearTimeout); timers = [];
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
      { t: "Al menos 3 casillas especiales en el camino", ok: Object.keys(g.specials).length >= 3 },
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
    const cells = [...Array(BOARD).keys()].map((i) => {
      const sp = g.specials[i];
      const label = i === 0 ? "Salida" : i === BOARD - 1 ? "Meta" : SPECIALS[sp] ? SPECIALS[sp].label : "";
      const tokens = (opts.teams || []).map((t, k) => (t.pos === i ? `<i class="g-token" style="background:${TEAM_COLORS[k]}" title="${esc(t.name)}"></i>` : "")).join("");
      const tag = opts.edit && i > 0 && i < BOARD - 1 ? "button" : "div";
      return `<${tag} ${tag === "button" ? `type="button" data-cell="${i}"` : ""} class="g-cell ${sp ? "sp-" + sp : ""} ${i === 0 ? "start" : ""} ${i === BOARD - 1 ? "goal" : ""}" aria-label="Casilla ${i + 1}${label ? ": " + label : ""}"><span class="g-cn">${i + 1}</span><span class="g-ci">${i === 0 ? "🚩" : i === BOARD - 1 ? "🏆" : SPECIALS[sp] ? SPECIALS[sp].icon : ""}</span>${label ? `<span class="g-cl">${label}</span>` : ""}<span class="g-toks">${tokens}</span></${tag}>`;
    });
    return `<div class="g-board">${cells.join("")}</div>`;
  }
  function editor() {
    const g = G();
    const cl = checklist(g);
    return `<div class="eyebrow"><span class="status-dot"></span> DISEÑA · PRUEBA · COMPARTE</div><div class="hero create-hero"><div><h1 id="game-title" tabindex="-1">Crea tu<br><em>juego.</em></h1><p class="lead">Diseña un juego musical para estudiantes de colegio, con los sonidos de la app. Te toca un caso al azar: edad y tema. Las preguntas, las respuestas y el camino los decides tú.</p></div><div class="hero-art g-art" aria-hidden="true">${boardMarkup({ specials: { 3: "tambora", 6: "silencio", 10: "bajada", 12: "tambora" } })}</div></div>
<section class="panel g-step"><div class="panel-label"><b>01</b> TU CASO</div>${g.caso ? `<div class="g-caso"><div><span>Edad</span><b>${g.caso.edad}</b></div><div><span>Tema</span><b>${g.caso.tema}</b></div><div><span>Formato</span><b>Camino de casillas</b></div></div><p class="small">Sonidos que encajan con el tema: ${TEMAS.find((t) => t.name === g.caso.tema).hint}.</p><button type="button" class="ghost" id="g-resort">Volver a sortear</button>` : `<p>Toca el botón y la app te asigna una edad y un tema. Así cada juego es distinto.</p><button type="button" id="g-sort">🎲 Sortear mi caso</button>`}</section>
<section class="panel g-step"><div class="panel-label"><b>02</b> TU JUEGO</div><label>Tu nombre <span class="optional">· quien diseña el juego</span><input id="g-author" maxlength="80" value="${esc(state.profile?.name || "")}" placeholder="Nombre y apellido"></label><div class="form-columns"><label>Título del juego<input id="g-title" maxlength="80" value="${esc(g.title)}" placeholder="Ej.: El viaje de la tambora"></label><label>Historia o personaje <span class="optional">· opcional</span><input id="g-story" maxlength="400" value="${esc(g.story)}" placeholder="Ej.: Ayuda a la tambora a llegar al carnaval"></label></div><label>Objetivo musical<textarea id="g-objective" maxlength="400" rows="2" placeholder="¿Qué debe aprender o reconocer el niño al jugar?">${esc(g.objective)}</textarea></label></section>
<section class="panel g-step"><div class="panel-label"><b>03</b> TUS PREGUNTAS <span class="small">· ordénalas de fácil a difícil</span></div><div id="g-questions">${g.questions.map((q, i) => qCard(q, i, g.questions.length)).join("")}</div>${g.questions.length < MAXQ ? `<button type="button" id="g-addq" class="secondary">+ Agregar pregunta</button>` : `<p class="small">Llegaste al máximo de ${MAXQ} preguntas.</p>`}</section>
<section class="panel g-step"><div class="panel-label"><b>04</b> EL CAMINO</div><p class="small">Toca una casilla para cambiarla: normal → 🪘 Tambora (avanza 2) → 🤫 Silencio (pierde turno) → ⬇ Bajada (retrocede 2).</p><div id="g-board-edit">${boardMarkup(g, { edit: true })}</div></section>
<section class="panel g-step"><div class="panel-label"><b>05</b> CÓMO LO USARÍAS</div><label>¿En qué momento de la clase lo usarías y cómo lo organizarías?<textarea id="g-use" maxlength="600" rows="3" placeholder="Ej.: Al final de la clase, por equipos de 5, proyectado en el tablero…">${esc(g.use)}</textarea></label></section>
<section class="panel g-step"><div class="panel-label"><b>06</b> PRUEBA Y ENTREGA</div><ul class="g-check" id="g-check">${cl.map((x) => `<li class="${x.ok ? "ok" : ""}"><span aria-hidden="true">${x.ok ? "✓" : "○"}</span>${x.t}</li>`).join("")}</ul><p class="small">Esta lista solo te ayuda a no olvidar nada; quien evalúa es tu profesor.</p><div class="actions"><button type="button" id="g-play">▶ Probar el juego</button><button type="button" class="secondary" id="g-copy">Copiar enlace del juego</button><button type="button" class="secondary" id="g-pdf">Descargar ficha (PDF)</button></div><p class="small">Entrega a tu profesor la ficha en PDF; el enlace va dentro de la ficha.</p></section>`;
  }
  function refreshChecks() {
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
    para(g.caso ? `Edad: ${g.caso.edad}    ·    Tema: ${g.caso.tema}    ·    Formato: Camino de casillas\nSorteado: ${g.caso.when || "—"}` : "Sin caso sorteado.");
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
    para(sp.length ? sp.map(([i, v]) => `Casilla ${Number(i) + 1}: ${SPECIALS[v].label} (${SPECIALS[v].effect})`).join("\n") : "Sin casillas especiales.");
    head("Enlace para jugar");
    const url = shareURL(g);
    doc.setFontSize(8); doc.setTextColor(20, 75, 83);
    const ul = doc.splitTextToSize(url, W); room(ul.length * 3.6 + 4);
    doc.textWithLink(ul[0], L, y + 2.8, { url }); y += 3.6; ul.slice(1).forEach((l) => { doc.text(l, L, y + 2.8); y += 3.6; });
    const name = "TIC-juego-" + ((g.title || "sin-titulo").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "sin-titulo") + ".pdf";
    doc.save(name);
    toast("Ficha descargada.");
  }

  // --- modo juego ---
  let play = null;
  function setup(g, shared) {
    return `<div class="exercise-top">${shared ? "<span></span>" : '<a class="back-link" href="#juego">← Volver al editor</a>'}<span class="pill">Camino de casillas</span></div><div class="g-play-head"><div class="eyebrow">${g.caso ? esc(g.caso.edad + " · " + g.caso.tema) : "JUEGO MUSICAL"}</div><h1 id="game-title" tabindex="-1">${esc(g.title.trim() || "Juego musical")}</h1>${g.story.trim() ? `<p class="lead">${esc(g.story.trim())}</p>` : ""}</div>
<section class="panel g-setup"><div class="panel-label">¿CUÁNTOS EQUIPOS VAN A JUGAR?</div><div class="g-teams-pick">${[2, 3, 4].map((n) => `<button type="button" class="${n === 2 ? "" : "secondary"}" data-teams="${n}">${n} equipos</button>`).join("")}</div><div id="g-team-names" class="g-team-names"></div><p class="small">Por turnos, cada equipo responde una pregunta. Si acierta, tira el dado y avanza. Gana quien llegue primero a la meta 🏆.</p><button type="button" id="g-start" class="teacher-toggle">¡A jugar! →</button></section>`;
  }
  function bindSetup(g) {
    let n = 2;
    const names = () => { $("#g-team-names").innerHTML = [...Array(n).keys()].map((k) => `<label><i class="g-token" style="background:${TEAM_COLORS[k]}"></i><input maxlength="20" value="Equipo ${k + 1}" data-team="${k}" aria-label="Nombre del equipo ${k + 1}"></label>`).join(""); };
    names();
    $$("[data-teams]").forEach((b) => b.addEventListener("click", () => { n = Number(b.dataset.teams); $$("[data-teams]").forEach((x) => x.classList.toggle("secondary", x !== b)); names(); }));
    $("#g-start").addEventListener("click", () => {
      const teams = $$("[data-team]").map((inp, k) => ({ name: inp.value.trim() || "Equipo " + (k + 1), pos: 0, skip: false }));
      play = { g, teams, turn: 0, qi: 0, phase: "ask", qs: g.questions.filter(qReady), msg: "" };
      drawPlay();
    });
  }
  function drawPlay() {
    const p = play, g = p.g, t = p.teams[p.turn], q = p.qs[p.qi % p.qs.length];
    const view = $("#game-view");
    if (p.phase === "win") {
      view.innerHTML = `<div class="g-win"><div class="g-trophy" aria-hidden="true">🏆</div><h1 id="game-title" tabindex="-1">¡Ganó ${esc(t.name)}!</h1><p class="lead">${esc(g.title.trim() || "Juego musical")}</p>${boardMarkup(g, { teams: p.teams })}<div class="actions" style="justify-content:center"><button type="button" id="g-again">Jugar otra vez</button></div></div>`;
      $("#g-again").addEventListener("click", () => { p.teams.forEach((x) => { x.pos = 0; x.skip = false; }); p.turn = 0; p.qi = 0; p.phase = "ask"; drawPlay(); });
      return;
    }
    view.innerHTML = `<div class="g-play"><div class="g-play-board">${boardMarkup(g, { teams: p.teams })}<div class="g-legend">${p.teams.map((x, k) => `<span class="${k === p.turn ? "now" : ""}"><i class="g-token" style="background:${TEAM_COLORS[k]}"></i>${esc(x.name)} · casilla ${x.pos + 1}${x.skip ? " · 🤫" : ""}</span>`).join("")}</div></div>
<section class="panel g-qcard" style="border-color:${TEAM_COLORS[p.turn]}"><div class="g-turn"><i class="g-token" style="background:${TEAM_COLORS[p.turn]}"></i>Turno de <b>${esc(t.name)}</b></div><div class="small">${TYPES[q.type].icon} ${TYPES[q.type].label} · pregunta ${(p.qi % p.qs.length) + 1} de ${p.qs.length}</div><h2 id="game-title" tabindex="-1">${esc(q.text)}</h2>${hasAudio(q) ? `<button type="button" id="g-listen" class="secondary g-listen">▶ Escuchar</button>` : ""}<div class="g-answers">${q.options.map((o, j) => (o.trim() || q.type === "tf") ? `<button type="button" class="g-ans" data-ans="${j}" ${p.phase !== "ask" ? "disabled" : ""}>${esc(o)}</button>` : "").join("")}</div><div id="g-msg" class="g-msg" role="status">${p.msg}</div>${p.phase === "next" ? `<button type="button" id="g-next" class="teacher-toggle">Siguiente turno →</button>` : ""}</section></div>`;
    $("#g-listen")?.addEventListener("click", () => playQ(q));
    $$(".g-ans").forEach((b) => b.addEventListener("click", () => answer(Number(b.dataset.ans))));
    $("#g-next")?.addEventListener("click", nextTurn);
    if (p.phase === "next" && p.last !== undefined) {
      $$(".g-ans").forEach((b) => { const j = Number(b.dataset.ans); if (j === q.correct) b.classList.add("right"); else if (j === p.last) b.classList.add("wrong"); });
    }
  }
  function answer(j) {
    const p = play, q = p.qs[p.qi % p.qs.length], t = p.teams[p.turn];
    stop();
    p.last = j;
    if (j === q.correct) {
      const roll = 1 + Math.floor(Math.random() * 3);
      t.pos = Math.min(BOARD - 1, t.pos + roll);
      let extra = "";
      const sp = p.g.specials[t.pos];
      if (sp === "tambora") { t.pos = Math.min(BOARD - 1, t.pos + 2); extra = " 🪘 ¡Tambora! Avanza 2 más."; }
      if (sp === "silencio") { t.skip = true; extra = " 🤫 Silencio: pierde el próximo turno."; }
      if (sp === "bajada") { t.pos = Math.max(0, t.pos - 2); extra = " ⬇ Bajada: retrocede 2."; }
      p.msg = `<b class="g-ok">¡Correcto!</b> Dado: <span class="g-dice">${["⚀", "⚁", "⚂"][roll - 1]}</span> avanza ${roll}.${extra}`;
      if (t.pos >= BOARD - 1) { p.phase = "win"; return drawPlay(); }
    } else {
      p.msg = `<b class="g-no">Esta vez no.</b> La respuesta era: «${esc(q.options[q.correct])}».`;
    }
    p.phase = "next";
    drawPlay();
  }
  function nextTurn() {
    const p = play;
    p.qi++; p.msg = ""; p.last = undefined; p.phase = "ask";
    let guard = 0;
    do {
      p.turn = (p.turn + 1) % p.teams.length;
      if (p.teams[p.turn].skip) { p.teams[p.turn].skip = false; toast(p.teams[p.turn].name + " pierde este turno 🤫"); continue; }
      break;
    } while (++guard < 8);
    drawPlay();
  }

  // --- rutas ---
  function render(hash) {
    stop();
    const view = $("#game-view");
    if (hash === "juego") { view.innerHTML = editor(); bindEditor(); return; }
    let g = null, shared = false;
    if (hash.startsWith("jugar=")) { g = unpackGame(hash.slice(6)); shared = true; }
    else if (hash === "jugar") { const own = G(); g = own.questions.some(qReady) ? own : null; }
    if (!g) { view.innerHTML = `<div class="empty"><h1 id="game-title" tabindex="-1">No se pudo abrir el juego</h1><p>El enlace está incompleto o el juego todavía no tiene preguntas listas.</p><a class="button" href="#juego">Ir a Crea tu juego</a></div>`; return; }
    play = null;
    view.innerHTML = setup(g, shared);
    bindSetup(g);
  }
  const valid = (hash) => hash === "juego" || hash === "jugar" || hash.startsWith("jugar=");
  window.TIC_GAME = { clean, render, valid, stop };
})();
