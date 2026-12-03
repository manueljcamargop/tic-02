import { NOTES, RHYTHM_FIGURES, CHORD_QUALITIES, NOTE_MAP, buildTriadNotes } from './theory.js';
import { audio } from './audio.js';
import { upsertCustomGame } from './storage.js';
import { renderRhythmFigureSVG, renderStaffSVG } from './components/notation.js';
import { renderPiano } from './components/piano.js';
import { uid, escapeHtml, MECHANIC_META, showToast } from './utils.js';

export function createBlankRound(mechanic = 'rhythm_echo') {
  const id = uid('rnd');
  if (mechanic === 'rhythm_echo') {
    return {
      id,
      mechanic: 'rhythm_echo',
      subMode: 'build',
      prompt: 'Escucha el ritmo y arma las figuras en orden:',
      hint: 'Cuenta los pulsos con calma.',
      bpm: 90,
      figures: ['quarter', 'eighth_pair', 'quarter', 'rest'],
    };
  }
  if (mechanic === 'melody_quest') {
    return {
      id,
      mechanic: 'melody_quest',
      subMode: 'echo',
      prompt: 'Escucha la melodía y repítela en el piano:',
      hint: 'Fíjate en la primera nota de color.',
      bpm: 95,
      notes: ['C4', 'E4', 'G4'],
      missingIndex: 2,
    };
  }
  if (mechanic === 'harmony_lab') {
    return {
      id,
      mechanic: 'harmony_lab',
      subMode: 'build_chord',
      prompt: 'Construye el acorde tocando sus 3 notas en el piano:',
      hint: 'Escucha cómo suenan las tres notas juntas.',
      rootNote: 'C4',
      quality: 'major',
      targetNotes: ['C4', 'E4', 'G4'],
    };
  }
  return {
    id,
    mechanic: 'music_trivia',
    prompt: '¿Qué escuchaste en este ejemplo musical?',
    hint: 'Puedes volver a escuchar las veces que necesites.',
    audioAttachment: {
      type: 'none',
      bpm: 92,
      figures: ['quarter', 'quarter', 'eighth_pair', 'quarter'],
      notes: ['C4', 'D4', 'E4'],
      rootNote: 'C4',
      quality: 'major',
    },
    options: ['Opción 1', 'Opción 2', 'Opción 3'],
    correctIndex: 0,
  };
}

export function createBlankGame() {
  return {
    id: uid('custom'),
    title: 'Mi Nuevo Juego Musical',
    description: 'Reto personalizado creado para mis estudiantes.',
    topic: 'mixto',
    ageRange: '8-11 años',
    isPreset: false,
    settings: {
      lives: 5,
      basePoints: 100,
      streakBonus: true,
      rewardMessage: '¡Excelente clase! Han completado el desafío musical.',
    },
    rounds: [createBlankRound('rhythm_echo')],
  };
}

export function renderStudioView(container, initialDraft, callbacks) {
  let draft = structuredClone(initialDraft || createBlankGame());
  if (!draft.rounds || draft.rounds.length === 0) {
    draft.rounds = [createBlankRound('rhythm_echo')];
  }
  let selectedRoundIdx = 0;

  function render() {
    if (selectedRoundIdx >= draft.rounds.length) {
      selectedRoundIdx = Math.max(0, draft.rounds.length - 1);
    }
    const round = draft.rounds[selectedRoundIdx];

    container.innerHTML = `
      <div class="toolbar-row" style="margin-bottom:16px;">
        <div>
          <h2 style="font-family:var(--font-display);margin:0;">🛠️ Taller del Profesor — Creador de Juegos</h2>
          <p style="margin:4px 0 0;color:var(--text-muted);font-size:0.92rem;">
            Diseña tus propios retos de ritmo, melodía, armonía o trivia auditiva para tu clase.
          </p>
        </div>
        <div class="toolbar-actions">
          <button type="button" class="btn btn-secondary" id="studio-export">⬇️ Exportar JSON</button>
          <button type="button" class="btn btn-success" id="studio-save">💾 Guardar Juego</button>
          <button type="button" class="btn btn-primary" id="studio-test">▶ Guardar y Jugar</button>
        </div>
      </div>

      <div class="studio-layout">
        <!-- Left Sidebar: Game Settings & Rounds -->
        <aside>
          <div class="panel">
            <h3 class="panel-title" style="margin-bottom:12px;">📋 Datos del Juego</h3>
            <div class="form-field" style="margin-bottom:10px;">
              <label for="g-title">Título del juego</label>
              <input id="g-title" class="form-input" value="${escapeHtml(draft.title)}" />
            </div>
            <div class="form-field" style="margin-bottom:10px;">
              <label for="g-desc">Descripción para los niños</label>
              <textarea id="g-desc" class="form-textarea" rows="2">${escapeHtml(draft.description)}</textarea>
            </div>
            <div class="form-grid" style="grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
              <div class="form-field">
                <label for="g-topic">Temática</label>
                <select id="g-topic" class="form-select">
                  <option value="ritmo" ${draft.topic === 'ritmo' ? 'selected' : ''}>🥁 Ritmo</option>
                  <option value="melodia" ${draft.topic === 'melodia' ? 'selected' : ''}>🎹 Melodía</option>
                  <option value="armonia" ${draft.topic === 'armonia' ? 'selected' : ''}>🎶 Armonía</option>
                  <option value="mixto" ${draft.topic === 'mixto' ? 'selected' : ''}>🌟 Mixto</option>
                </select>
              </div>
              <div class="form-field">
                <label for="g-age">Edad sugerida</label>
                <select id="g-age" class="form-select">
                  <option value="8-9 años" ${draft.ageRange === '8-9 años' ? 'selected' : ''}>8-9 años</option>
                  <option value="9-10 años" ${draft.ageRange === '9-10 años' ? 'selected' : ''}>9-10 años</option>
                  <option value="10-11 años" ${draft.ageRange === '10-11 años' ? 'selected' : ''}>10-11 años</option>
                  <option value="8-11 años" ${draft.ageRange === '8-11 años' ? 'selected' : ''}>8-11 años</option>
                </select>
              </div>
            </div>

            <div class="form-grid" style="grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
              <div class="form-field">
                <label for="g-lives">Vidas / Modo</label>
                <select id="g-lives" class="form-select">
                  <option value="3" ${draft.settings.lives === 3 ? 'selected' : ''}>3 Vidas (Reto)</option>
                  <option value="5" ${draft.settings.lives === 5 ? 'selected' : ''}>5 Vidas (Normal)</option>
                  <option value="0" ${draft.settings.lives === 0 ? 'selected' : ''}>∞ Práctica libre</option>
                </select>
              </div>
              <div class="form-field">
                <label for="g-points">Puntos base / reto</label>
                <input id="g-points" type="number" min="50" max="500" step="10" class="form-input" value="${draft.settings.basePoints}" />
              </div>
            </div>

            <div class="form-field">
              <label for="g-reward">Mensaje de premio al ganar</label>
              <input id="g-reward" class="form-input" value="${escapeHtml(draft.settings.rewardMessage || '')}" placeholder="Ej: ¡Ganaron 5 min de juego libre!" />
            </div>
          </div>

          <div class="panel">
            <div class="panel-header" style="margin-bottom:8px;">
              <h3 class="panel-title">🎯 Rondas (${draft.rounds.length})</h3>
              <button type="button" class="btn btn-primary btn-sm" id="btn-add-round">+ Añadir Ronda</button>
            </div>
            <div class="round-list">
              ${draft.rounds.map((r, idx) => {
                const meta = MECHANIC_META[r.mechanic] || MECHANIC_META.music_trivia;
                return `
                  <div class="round-item ${idx === selectedRoundIdx ? 'active' : ''}" data-round-select="${idx}">
                    <div class="round-item-info">
                      <div class="round-item-title">${idx + 1}. ${meta.icon} ${meta.name}</div>
                      <div class="round-item-sub">${escapeHtml(r.prompt || '').slice(0, 42)}</div>
                    </div>
                    <div class="round-item-btns">
                      <button type="button" class="mini-icon-btn" data-round-up="${idx}" title="Subir">↑</button>
                      <button type="button" class="mini-icon-btn" data-round-dup="${idx}" title="Duplicar">⧉</button>
                      <button type="button" class="mini-icon-btn" data-round-del="${idx}" title="Eliminar">✕</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </aside>

        <!-- Right Editor: Active Round Builder -->
        <section class="panel">
          <div class="panel-header">
            <h3 class="panel-title">Editando Ronda ${selectedRoundIdx + 1}</h3>
            <span class="badge badge-custom">Herramienta interactiva</span>
          </div>

          <label style="font-size:0.85rem;font-weight:800;display:block;margin-bottom:8px;">
            1. Elige la mecánica musical para esta ronda:
          </label>
          <div class="mechanic-picker">
            ${Object.entries(MECHANIC_META).map(([key, info]) => `
              <button type="button" class="mechanic-card ${round.mechanic === key ? 'active' : ''}" data-set-mechanic="${key}">
                <span class="m-icon">${info.icon}</span>
                <span class="m-name">${info.name}</span>
                <span class="m-desc">${info.desc}</span>
              </button>
            `).join('')}
          </div>

          <div class="form-grid" style="margin-bottom:16px;">
            <div class="form-field">
              <label for="r-prompt">Consigna / Pregunta para los niños</label>
              <input id="r-prompt" class="form-input" value="${escapeHtml(round.prompt || '')}" />
            </div>
            <div class="form-field">
              <label for="r-hint">Pista opcional del profe</label>
              <input id="r-hint" class="form-input" value="${escapeHtml(round.hint || '')}" placeholder="Ej: Empieza en la nota Do..." />
            </div>
          </div>

          <div id="round-mechanic-editor"></div>
        </section>
      </div>
    `;

    bindGlobalGameInputs();
    bindRoundListEvents();
    renderMechanicEditor(round);
  }

  function bindGlobalGameInputs() {
    container.querySelector('#g-title').addEventListener('input', e => { draft.title = e.target.value; });
    container.querySelector('#g-desc').addEventListener('input', e => { draft.description = e.target.value; });
    container.querySelector('#g-topic').addEventListener('change', e => { draft.topic = e.target.value; });
    container.querySelector('#g-age').addEventListener('change', e => { draft.ageRange = e.target.value; });
    container.querySelector('#g-lives').addEventListener('change', e => { draft.settings.lives = Number(e.target.value); });
    container.querySelector('#g-points').addEventListener('input', e => { draft.settings.basePoints = Math.max(20, Number(e.target.value) || 100); });
    container.querySelector('#g-reward').addEventListener('input', e => { draft.settings.rewardMessage = e.target.value; });

    container.querySelector('#studio-save').addEventListener('click', () => {
      if (!draft.title.trim()) draft.title = 'Juego Musical Sin Título';
      const saved = upsertCustomGame(draft);
      draft = structuredClone(saved);
      showToast('✅ ¡Juego guardado en tu Biblioteca!');
      if (callbacks.onSaved) callbacks.onSaved(saved);
    });

    container.querySelector('#studio-test').addEventListener('click', () => {
      if (!draft.title.trim()) draft.title = 'Juego Musical Sin Título';
      const saved = upsertCustomGame(draft);
      showToast('🚀 ¡Juego guardado! Iniciando partida...');
      if (callbacks.onPlayGame) callbacks.onPlayGame(saved);
    });

    container.querySelector('#studio-export').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(draft.title || 'musijuego').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('📦 Archivo JSON exportado para compartir con otros profes.');
    });

    container.querySelector('#btn-add-round').addEventListener('click', () => {
      const defaultMech = draft.topic === 'melodia'
        ? 'melody_quest'
        : draft.topic === 'armonia'
          ? 'harmony_lab'
          : 'rhythm_echo';
      draft.rounds.push(createBlankRound(defaultMech));
      selectedRoundIdx = draft.rounds.length - 1;
      render();
    });
  }

  function bindRoundListEvents() {
    container.querySelectorAll('[data-round-select]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        selectedRoundIdx = Number(el.dataset.roundSelect);
        render();
      });
    });

    container.querySelectorAll('[data-round-up]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.roundUp);
        if (i > 0) {
          [draft.rounds[i - 1], draft.rounds[i]] = [draft.rounds[i], draft.rounds[i - 1]];
          selectedRoundIdx = i - 1;
          render();
        }
      });
    });

    container.querySelectorAll('[data-round-dup]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.roundDup);
        const copy = structuredClone(draft.rounds[i]);
        copy.id = uid('rnd');
        draft.rounds.splice(i + 1, 0, copy);
        selectedRoundIdx = i + 1;
        render();
      });
    });

    container.querySelectorAll('[data-round-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (draft.rounds.length <= 1) {
          showToast('⚠️ El juego debe tener al menos 1 ronda.');
          return;
        }
        const i = Number(btn.dataset.roundDel);
        draft.rounds.splice(i, 1);
        if (selectedRoundIdx >= draft.rounds.length) {
          selectedRoundIdx = draft.rounds.length - 1;
        }
        render();
      });
    });

    container.querySelectorAll('[data-set-mechanic]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mech = btn.dataset.setMechanic;
        if (draft.rounds[selectedRoundIdx].mechanic !== mech) {
          draft.rounds[selectedRoundIdx] = createBlankRound(mech);
          render();
        }
      });
    });

    container.querySelector('#r-prompt').addEventListener('input', e => {
      draft.rounds[selectedRoundIdx].prompt = e.target.value;
      const titleEl = container.querySelector(`.round-item[data-round-select="${selectedRoundIdx}"] .round-item-sub`);
      if (titleEl) titleEl.textContent = e.target.value.slice(0, 42);
    });
    container.querySelector('#r-hint').addEventListener('input', e => {
      draft.rounds[selectedRoundIdx].hint = e.target.value;
    });
  }

  function renderMechanicEditor(round) {
    const host = container.querySelector('#round-mechanic-editor');
    if (round.mechanic === 'rhythm_echo') {
      renderRhythmEditor(host, round);
    } else if (round.mechanic === 'melody_quest') {
      renderMelodyEditor(host, round);
    } else if (round.mechanic === 'harmony_lab') {
      renderHarmonyEditor(host, round);
    } else {
      renderTriviaEditor(host, round);
    }
  }

  function renderRhythmEditor(host, round) {
    if (!round.figures || !round.figures.length) {
      round.figures = ['quarter', 'quarter', 'eighth_pair', 'quarter'];
    }
    host.innerHTML = `
      <div style="border-top:1px solid var(--border);padding-top:16px;">
        <div class="form-grid" style="margin-bottom:14px;">
          <div class="form-field">
            <label for="re-submode">Modo de juego rítmico</label>
            <select id="re-submode" class="form-select">
              <option value="build" ${round.subMode === 'build' ? 'selected' : ''}>🧩 Escucha y Arma el Patrón</option>
              <option value="tap" ${round.subMode === 'tap' ? 'selected' : ''}>🥁 Toca el Tambor al Compás</option>
              <option value="quiz" ${round.subMode === 'quiz' ? 'selected' : ''}>🎴 Quiz Auditivo de Tarjetas</option>
            </select>
          </div>
          <div class="form-field">
            <label for="re-bpm">Velocidad (Tempo): <strong id="re-bpm-val">${round.bpm || 90}</strong> BPM</label>
            <input id="re-bpm" type="range" min="60" max="135" value="${round.bpm || 90}" style="margin-top:8px;" />
          </div>
        </div>

        <label style="font-size:0.85rem;font-weight:800;display:block;margin-bottom:8px;">
          2. Construye el patrón rítmico (${round.figures.length} figuras — haz clic en una tarjeta para cambiar su figura):
        </label>
        <div class="rhythm-slots" id="re-slots">
          ${round.figures.map((figId, idx) => {
            const fig = RHYTHM_FIGURES[figId] || RHYTHM_FIGURES.quarter;
            return `
              <button type="button" class="rhythm-slot-btn active" data-fig-idx="${idx}" title="Clic para cambiar figura">
                ${renderRhythmFigureSVG(figId, 38, '#9a3412')}
                <span>${fig.name}</span>
                <small style="color:#c2410c;">${fig.syllable}</small>
              </button>
            `;
          }).join('')}
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:14px;">
          <button type="button" class="btn btn-primary" id="re-preview">▶ Escuchar Ritmo</button>
          <button type="button" class="btn btn-secondary btn-sm" id="re-add-fig">+ Agregar Pulso</button>
          <button type="button" class="btn btn-secondary btn-sm" id="re-rem-fig">- Quitar Pulso</button>
        </div>
      </div>
    `;

    const figOrder = ['quarter', 'eighth_pair', 'rest', 'half'];
    host.querySelector('#re-submode').addEventListener('change', e => { round.subMode = e.target.value; });
    host.querySelector('#re-bpm').addEventListener('input', e => {
      round.bpm = Number(e.target.value);
      host.querySelector('#re-bpm-val').textContent = round.bpm;
    });

    host.querySelectorAll('[data-fig-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.figIdx);
        const cur = round.figures[idx];
        const next = figOrder[(figOrder.indexOf(cur) + 1) % figOrder.length];
        round.figures[idx] = next;
        renderRhythmEditor(host, round);
      });
    });

    host.querySelector('#re-add-fig').addEventListener('click', () => {
      if (round.figures.length < 8) {
        round.figures.push('quarter');
        renderRhythmEditor(host, round);
      } else {
        showToast('Máximo 8 figuras por reto para niños de 8–11 años.');
      }
    });
    host.querySelector('#re-rem-fig').addEventListener('click', () => {
      if (round.figures.length > 2) {
        round.figures.pop();
        renderRhythmEditor(host, round);
      }
    });
    host.querySelector('#re-preview').addEventListener('click', () => {
      audio.playRhythmFigures(round.figures, round.bpm || 90);
    });
  }

  function renderMelodyEditor(host, round) {
    if (!round.notes || !round.notes.length) round.notes = ['C4', 'E4', 'G4'];
    if (round.missingIndex >= round.notes.length) round.missingIndex = round.notes.length - 1;

    host.innerHTML = `
      <div style="border-top:1px solid var(--border);padding-top:16px;">
        <div class="form-grid" style="margin-bottom:14px;">
          <div class="form-field">
            <label for="me-submode">Modo melódico</label>
            <select id="me-submode" class="form-select">
              <option value="echo" ${round.subMode === 'echo' ? 'selected' : ''}>🎹 Eco Melódico (tocar en el piano)</option>
              <option value="complete" ${round.subMode === 'complete' ? 'selected' : ''}>❓ Completa la Nota Misteriosa</option>
              <option value="contour" ${round.subMode === 'contour' ? 'selected' : ''}>📈 Contorno Melódico (¿Sube o Baja?)</option>
            </select>
          </div>
          <div class="form-field">
            <label for="me-bpm">Tempo: <strong id="me-bpm-val">${round.bpm || 95}</strong> BPM</label>
            <input id="me-bpm" type="range" min="65" max="140" value="${round.bpm || 95}" style="margin-top:8px;" />
          </div>
        </div>

        <label style="font-size:0.85rem;font-weight:800;display:block;margin-bottom:6px;">
          2. Melodía en el Pentagrama (haz clic en las teclas del piano abajo para añadir notas, máx. 8):
        </label>
        <div class="staff-card" id="me-staff-preview">
          ${renderStaffSVG(round.notes, { mysteryIndex: round.subMode === 'complete' ? round.missingIndex : -1 })}
        </div>

        <div class="melody-strip" style="margin-top:10px;">
          ${round.notes.map((nId, idx) => {
            const note = NOTE_MAP[nId] || NOTE_MAP.C4;
            const isMystery = round.subMode === 'complete' && round.missingIndex === idx;
            return `
              <span class="note-pill ${isMystery ? 'mystery' : ''}" style="background:${note.color};">
                ${isMystery ? `❓ (${note.solfege})` : note.solfege}
                ${round.subMode === 'complete' ? `<button type="button" data-me-mystery="${idx}" title="Marcar como nota misteriosa">?</button>` : ''}
                <button type="button" data-me-del="${idx}" title="Quitar nota">×</button>
              </span>
            `;
          }).join('')}
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0;">
          <button type="button" class="btn btn-primary" id="me-play">▶ Escuchar Melodía</button>
          <button type="button" class="btn btn-secondary btn-sm" id="me-clear">🗑️ Vaciar</button>
        </div>

        <div id="me-piano-mount"></div>
      </div>
    `;

    host.querySelector('#me-submode').addEventListener('change', e => {
      round.subMode = e.target.value;
      renderMelodyEditor(host, round);
    });
    host.querySelector('#me-bpm').addEventListener('input', e => {
      round.bpm = Number(e.target.value);
      host.querySelector('#me-bpm-val').textContent = round.bpm;
    });
    host.querySelectorAll('[data-me-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (round.notes.length <= 2) {
          showToast('Mínimo 2 notas en la melodía.');
          return;
        }
        round.notes.splice(Number(btn.dataset.meDel), 1);
        renderMelodyEditor(host, round);
      });
    });
    host.querySelectorAll('[data-me-mystery]').forEach(btn => {
      btn.addEventListener('click', () => {
        round.missingIndex = Number(btn.dataset.meMystery);
        renderMelodyEditor(host, round);
      });
    });
    host.querySelector('#me-clear').addEventListener('click', () => {
      round.notes = ['C4', 'E4'];
      renderMelodyEditor(host, round);
    });
    host.querySelector('#me-play').addEventListener('click', () => {
      audio.playMelody(round.notes, round.bpm || 95);
    });

    renderPiano(host.querySelector('#me-piano-mount'), {
      includeSharps: true,
      showSolfege: true,
      onNoteClick: (noteId) => {
        if (round.notes.length >= 8) {
          showToast('Máximo 8 notas para mantener el reto ágil.');
          return;
        }
        round.notes.push(noteId);
        renderMelodyEditor(host, round);
      },
    });
  }

  function renderHarmonyEditor(host, round) {
    if (!round.targetNotes || !round.targetNotes.length) {
      round.targetNotes = buildTriadNotes(round.rootNote || 'C4', round.quality || 'major');
    }

    host.innerHTML = `
      <div style="border-top:1px solid var(--border);padding-top:16px;">
        <div class="form-grid" style="margin-bottom:14px;">
          <div class="form-field">
            <label for="he-submode">Modo de armonía</label>
            <select id="he-submode" class="form-select">
              <option value="build_chord" ${round.subMode === 'build_chord' ? 'selected' : ''}>🧱 Constructor de Acordes (tocar 3 notas)</option>
              <option value="emotion_quiz" ${round.subMode === 'emotion_quiz' ? 'selected' : ''}>☀️🌙 Detective: ¿Mayor, Menor o Disminuido?</option>
            </select>
          </div>
          <div class="form-field">
            <label for="he-root">Nota fundamental (Raíz)</label>
            <select id="he-root" class="form-select">
              ${NOTES.filter(n => n.id !== 'C5').map(n => `
                <option value="${n.id}" ${round.rootNote === n.id ? 'selected' : ''}>${n.solfege}</option>
              `).join('')}
            </select>
          </div>
          <div class="form-field">
            <label for="he-quality">Tipo de tríada</label>
            <select id="he-quality" class="form-select">
              ${Object.values(CHORD_QUALITIES).map(q => `
                <option value="${q.id}" ${round.quality === q.id ? 'selected' : ''}>${q.name} (${q.mood})</option>
              `).join('')}
            </select>
          </div>
        </div>

        <div class="melody-strip" style="margin-bottom:12px;">
          <strong style="margin-right:8px;">Notas del acorde:</strong>
          ${round.targetNotes.map(nId => {
            const note = NOTE_MAP[nId] || NOTE_MAP.C4;
            return `<span class="note-pill" style="background:${note.color};">${note.solfege}</span>`;
          }).join('')}
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <button type="button" class="btn btn-primary" id="he-play-block">▶ Escuchar Acorde Junto</button>
          <button type="button" class="btn btn-secondary" id="he-play-arp">▶ Escuchar Arpegio</button>
        </div>

        <p style="font-size:0.82rem;color:var(--text-muted);margin:0 0 8px;">
          También puedes activar o desactivar notas manualmente en el piano:
        </p>
        <div id="he-piano-mount"></div>
      </div>
    `;

    const rebuildFromPicker = () => {
      round.targetNotes = buildTriadNotes(round.rootNote, round.quality);
      renderHarmonyEditor(host, round);
    };

    host.querySelector('#he-submode').addEventListener('change', e => { round.subMode = e.target.value; });
    host.querySelector('#he-root').addEventListener('change', e => {
      round.rootNote = e.target.value;
      rebuildFromPicker();
    });
    host.querySelector('#he-quality').addEventListener('change', e => {
      round.quality = e.target.value;
      rebuildFromPicker();
    });

    host.querySelector('#he-play-block').addEventListener('click', () => {
      audio.playChord(round.targetNotes, 'block', round.rootNote);
    });
    host.querySelector('#he-play-arp').addEventListener('click', () => {
      audio.playChord(round.targetNotes, 'arpeggio', round.rootNote);
    });

    renderPiano(host.querySelector('#he-piano-mount'), {
      includeSharps: true,
      showSolfege: true,
      selectedNotes: round.targetNotes,
      onNoteClick: (noteId) => {
        if (round.targetNotes.includes(noteId)) {
          if (round.targetNotes.length > 2) {
            round.targetNotes = round.targetNotes.filter(n => n !== noteId);
          }
        } else {
          if (round.targetNotes.length < 4) {
            round.targetNotes.push(noteId);
          }
        }
        renderHarmonyEditor(host, round);
      },
    });
  }

  function renderTriviaEditor(host, round) {
    if (!round.audioAttachment) {
      round.audioAttachment = { type: 'none', bpm: 92, figures: ['quarter', 'quarter', 'eighth_pair', 'quarter'], notes: ['C4', 'E4', 'G4'], rootNote: 'C4', quality: 'major' };
    }
    if (!round.options || round.options.length < 2) {
      round.options = ['Opción A', 'Opción B', 'Opción C'];
    }
    const att = round.audioAttachment;

    host.innerHTML = `
      <div style="border-top:1px solid var(--border);padding-top:16px;">
        <div class="form-field" style="margin-bottom:14px;">
          <label for="tr-att-type">Audio adjunto a la pregunta (opcional)</label>
          <select id="tr-att-type" class="form-select">
            <option value="none" ${att.type === 'none' ? 'selected' : ''}>Sin audio (solo texto)</option>
            <option value="rhythm" ${att.type === 'rhythm' ? 'selected' : ''}>🥁 Adjuntar un Ritmo</option>
            <option value="melody" ${att.type === 'melody' ? 'selected' : ''}>🎹 Adjuntar una Melodía</option>
            <option value="chord" ${att.type === 'chord' ? 'selected' : ''}>🎶 Adjuntar un Acorde</option>
          </select>
        </div>

        <div id="tr-att-config" style="margin-bottom:16px;"></div>

        <label style="font-size:0.85rem;font-weight:800;display:block;margin-bottom:8px;">
          Opciones de respuesta (marca el círculo de la respuesta correcta):
        </label>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${round.options.map((opt, idx) => `
            <div style="display:flex;align-items:center;gap:8px;">
              <input type="radio" name="tr-correct" value="${idx}" ${round.correctIndex === idx ? 'checked' : ''} aria-label="Marcar opción ${idx + 1} como correcta" />
              <input type="text" class="form-input" data-tr-opt="${idx}" value="${escapeHtml(opt)}" />
              ${round.options.length > 2 ? `<button type="button" class="mini-icon-btn" data-tr-del="${idx}">✕</button>` : ''}
            </div>
          `).join('')}
        </div>
        ${round.options.length < 4 ? `<button type="button" class="btn btn-secondary btn-sm" id="tr-add-opt" style="margin-top:10px;">+ Añadir Opción</button>` : ''}
      </div>
    `;

    const attBox = host.querySelector('#tr-att-config');
    if (att.type === 'rhythm') {
      attBox.innerHTML = `
        <div style="background:var(--surface-alt);padding:12px;border-radius:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <span style="font-weight:800;font-size:0.86rem;">Haz clic en las figuras para editar el audio:</span>
            <button type="button" class="btn btn-primary btn-sm" id="tr-play-att">▶ Probar Ritmo</button>
          </div>
          <div class="rhythm-slots" style="margin-top:8px;">
            ${(att.figures || ['quarter', 'quarter', 'quarter', 'quarter']).map((f, idx) => `
              <button type="button" class="rhythm-slot-btn active" data-tr-fig="${idx}">
                ${renderRhythmFigureSVG(f, 34, '#9a3412')}
                <span>${RHYTHM_FIGURES[f]?.name || 'Negra'}</span>
              </button>
            `).join('')}
          </div>
        </div>`;
      const figOrder = ['quarter', 'eighth_pair', 'rest', 'half'];
      attBox.querySelectorAll('[data-tr-fig]').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = Number(btn.dataset.trFig);
          att.figures[i] = figOrder[(figOrder.indexOf(att.figures[i]) + 1) % figOrder.length];
          renderTriviaEditor(host, round);
        });
      });
      attBox.querySelector('#tr-play-att').addEventListener('click', () => audio.playRhythmFigures(att.figures, att.bpm || 90));
    } else if (att.type === 'melody') {
      attBox.innerHTML = `
        <div style="background:var(--surface-alt);padding:12px;border-radius:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <span style="font-weight:800;font-size:0.86rem;">Notas adjuntas: ${(att.notes || []).map(n => NOTE_MAP[n]?.solfege || n).join(' - ')}</span>
            <div>
              <button type="button" class="btn btn-primary btn-sm" id="tr-play-att">▶ Probar Melodía</button>
              <button type="button" class="btn btn-secondary btn-sm" id="tr-clear-att">Vaciar</button>
            </div>
          </div>
          <div id="tr-mini-piano"></div>
        </div>`;
      renderPiano(attBox.querySelector('#tr-mini-piano'), {
        includeSharps: false,
        onNoteClick: (nId) => {
          if (!att.notes) att.notes = [];
          if (att.notes.length < 6) {
            att.notes.push(nId);
            renderTriviaEditor(host, round);
          }
        },
      });
      attBox.querySelector('#tr-play-att').addEventListener('click', () => audio.playMelody(att.notes || ['C4', 'E4', 'G4'], 95));
      attBox.querySelector('#tr-clear-att').addEventListener('click', () => { att.notes = ['C4']; renderTriviaEditor(host, round); });
    } else if (att.type === 'chord') {
      attBox.innerHTML = `
        <div style="background:var(--surface-alt);padding:12px;border-radius:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <select id="tr-ch-root" class="form-select" style="width:auto;">
            ${NOTES.filter(n => n.id !== 'C5').map(n => `<option value="${n.id}" ${att.rootNote === n.id ? 'selected' : ''}>${n.solfege}</option>`).join('')}
          </select>
          <select id="tr-ch-qual" class="form-select" style="width:auto;">
            ${Object.values(CHORD_QUALITIES).map(q => `<option value="${q.id}" ${att.quality === q.id ? 'selected' : ''}>${q.name}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-primary btn-sm" id="tr-play-att">▶ Probar Acorde</button>
        </div>`;
      attBox.querySelector('#tr-ch-root').addEventListener('change', e => { att.rootNote = e.target.value; });
      attBox.querySelector('#tr-ch-qual').addEventListener('change', e => { att.quality = e.target.value; });
      attBox.querySelector('#tr-play-att').addEventListener('click', () => {
        audio.playChord(buildTriadNotes(att.rootNote || 'C4', att.quality || 'major'), 'both', att.rootNote || 'C4');
      });
    }

    host.querySelector('#tr-att-type').addEventListener('change', e => {
      att.type = e.target.value;
      renderTriviaEditor(host, round);
    });
    host.querySelectorAll('input[name="tr-correct"]').forEach(r => {
      r.addEventListener('change', e => { round.correctIndex = Number(e.target.value); });
    });
    host.querySelectorAll('[data-tr-opt]').forEach(inp => {
      inp.addEventListener('input', e => { round.options[Number(inp.dataset.trOpt)] = e.target.value; });
    });
    host.querySelectorAll('[data-tr-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.trDel);
        round.options.splice(idx, 1);
        if (round.correctIndex >= round.options.length) round.correctIndex = 0;
        renderTriviaEditor(host, round);
      });
    });
    const addOpt = host.querySelector('#tr-add-opt');
    if (addOpt) {
      addOpt.addEventListener('click', () => {
        round.options.push(`Opción ${round.options.length + 1}`);
        renderTriviaEditor(host, round);
      });
    }
  }

  render();
}
