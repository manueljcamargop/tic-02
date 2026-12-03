import { NOTE_MAP, RHYTHM_FIGURES, CHORD_QUALITIES, WHITE_NOTES, describeContour, buildTriadNotes } from './theory.js';
import { audio } from './audio.js';
import { recordGameSession } from './storage.js';
import { ACHIEVEMENTS } from './presets.js';
import { renderRhythmFigureSVG, renderRhythmSequenceBadge, renderStaffSVG } from './components/notation.js';
import { renderPiano, flashPianoKey } from './components/piano.js';
import { escapeHtml, TOPIC_META, launchConfetti, showToast } from './utils.js';

const DEFAULT_TEAM_NAMES = ['🥁 Los Tamborileros', '🎹 Notas Brillantes', '☀️ Estrellas del Sol', '🎶 Guardianes del Compás'];

export function renderPlayerView(container, game, callbacks) {
  let phase = 'lobby'; // 'lobby' | 'playing' | 'summary'
  let isTeamMode = false;
  let teams = [
    { name: DEFAULT_TEAM_NAMES[0], score: 0 },
    { name: DEFAULT_TEAM_NAMES[1], score: 0 },
  ];
  let activeTeamIdx = 0;

  let roundIdx = 0;
  let lives = game.settings?.lives ?? 5;
  const maxLives = game.settings?.lives ?? 5;
  let soloScore = 0;
  let streak = 0;
  let maxStreak = 0;
  let correctCount = 0;
  let roundAnswered = false;
  let keydownHandler = null;

  function cleanupListeners() {
    audio.stopAllScheduled();
    if (keydownHandler) {
      window.removeEventListener('keydown', keydownHandler);
      keydownHandler = null;
    }
  }

  function render() {
    cleanupListeners();
    if (phase === 'lobby') return renderLobby();
    if (phase === 'summary') return renderSummary();
    return renderArena();
  }

  function renderLobby() {
    const topic = TOPIC_META[game.topic] || TOPIC_META.mixto;
    container.innerHTML = `
      <div style="max-width:740px;margin:0 auto;">
        <button type="button" class="btn btn-secondary btn-sm" id="pl-back" style="margin-bottom:14px;">← Volver a la Biblioteca</button>
        <div class="arena-card">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
            <span class="badge ${topic.badgeClass}">${topic.icon} ${topic.label}</span>
            <span class="badge badge-age">${escapeHtml(game.ageRange || '8-11 años')}</span>
          </div>
          <h1 style="font-family:var(--font-display);margin:0 0 8px;font-size:1.85rem;">${escapeHtml(game.title)}</h1>
          <p style="color:var(--text-muted);margin:0 0 18px;">${escapeHtml(game.description)}</p>

          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:22px;">
            <span class="hud-pill">🎯 ${game.rounds.length} Rondas</span>
            <span class="hud-pill">${maxLives === 0 ? '∞ Modo Práctica Libre' : `❤️ ${maxLives} Vidas`}</span>
            <span class="hud-pill">⭐ ${game.settings?.basePoints || 100} pts / ronda</span>
          </div>

          <div style="border-top:1px solid var(--border);padding-top:18px;">
            <label style="font-weight:800;display:block;margin-bottom:10px;">¿Cómo van a jugar hoy?</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
              <button type="button" class="mechanic-card ${!isTeamMode ? 'active' : ''}" id="mode-solo">
                <span class="m-icon">🧑‍🎓</span>
                <span class="m-name">Modo Individual</span>
                <span class="m-desc">Ideal para 1 estudiante o práctica guiada</span>
              </button>
              <button type="button" class="mechanic-card ${isTeamMode ? 'active' : ''}" id="mode-teams">
                <span class="m-icon">👥</span>
                <span class="m-name">Modo Equipos (Clase)</span>
                <span class="m-desc">¡Turnos por equipo en el proyector o pizarra!</span>
              </button>
            </div>

            ${isTeamMode ? `
              <div style="background:var(--surface-alt);padding:14px;border-radius:12px;margin-bottom:16px;">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                  <strong style="font-size:0.9rem;">Equipos participantes (${teams.length}):</strong>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm" id="team-rem">-</button>
                    <button type="button" class="btn btn-secondary btn-sm" id="team-add">+</button>
                  </div>
                </div>
                <div class="form-grid" style="grid-template-columns:1fr 1fr;gap:8px;">
                  ${teams.map((t, i) => `
                    <input class="form-input" data-team-name="${i}" value="${escapeHtml(t.name)}" />
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <button type="button" class="btn btn-primary btn-lg" id="pl-start" style="width:100%;">
              🚀 ¡Comenzar Aventura Musical!
            </button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#pl-back').addEventListener('click', () => {
      cleanupListeners();
      callbacks.onExit();
    });
    container.querySelector('#mode-solo').addEventListener('click', () => { isTeamMode = false; renderLobby(); });
    container.querySelector('#mode-teams').addEventListener('click', () => { isTeamMode = true; renderLobby(); });

    if (isTeamMode) {
      container.querySelectorAll('[data-team-name]').forEach(inp => {
        inp.addEventListener('input', e => { teams[Number(e.target.dataset.teamName)].name = e.target.value; });
      });
      container.querySelector('#team-add').addEventListener('click', () => {
        if (teams.length < 4) {
          teams.push({ name: DEFAULT_TEAM_NAMES[teams.length], score: 0 });
          renderLobby();
        }
      });
      container.querySelector('#team-rem').addEventListener('click', () => {
        if (teams.length > 2) {
          teams.pop();
          renderLobby();
        }
      });
    }

    container.querySelector('#pl-start').addEventListener('click', () => {
      audio.ensureContext();
      phase = 'playing';
      roundIdx = 0;
      lives = maxLives;
      soloScore = 0;
      streak = 0;
      maxStreak = 0;
      correctCount = 0;
      activeTeamIdx = 0;
      teams.forEach(t => { t.score = 0; });
      render();
    });
  }

  function awardSuccess(bonusMultiplier = 1) {
    streak += 1;
    if (streak > maxStreak) maxStreak = streak;
    correctCount += 1;
    const base = game.settings?.basePoints || 100;
    const streakExtra = game.settings?.streakBonus && streak >= 2 ? (streak - 1) * 25 : 0;
    const gained = Math.round((base + streakExtra) * bonusMultiplier);

    if (isTeamMode) {
      teams[activeTeamIdx].score += gained;
    } else {
      soloScore += gained;
    }

    if (streak >= 3) audio.playCombo();
    else audio.playSuccess();
    return gained;
  }

  function registerMistake() {
    streak = 0;
    if (maxLives > 0) {
      lives = Math.max(0, lives - 1);
    }
    audio.playError();
  }

  function advanceNextRound() {
    if (maxLives > 0 && lives <= 0) {
      phase = 'summary';
      render();
      return;
    }
    if (roundIdx + 1 >= game.rounds.length) {
      phase = 'summary';
      render();
      return;
    }
    roundIdx += 1;
    if (isTeamMode) {
      activeTeamIdx = (activeTeamIdx + 1) % teams.length;
    }
    render();
  }

  function renderArena() {
    const round = game.rounds[roundIdx];
    roundAnswered = false;
    const progressPct = Math.round(((roundIdx) / game.rounds.length) * 100);
    const totalScoreDisplay = isTeamMode
      ? teams.reduce((acc, t) => acc + t.score, 0)
      : soloScore;

    container.innerHTML = `
      <div style="max-width:880px;margin:0 auto;">
        <div class="player-hud">
          <button type="button" class="btn btn-secondary btn-sm" id="ar-quit">✕ Salir</button>
          <div class="hud-progress">
            <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:800;">
              <span>${escapeHtml(game.title)}</span>
              <span>Ronda ${roundIdx + 1} de ${game.rounds.length}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${progressPct}%"></div>
            </div>
          </div>
          <div class="hud-badges">
            <span class="hud-pill">${maxLives === 0 ? '∞ Práctica' : `${'❤️'.repeat(lives)}${'🤍'.repeat(Math.max(0, maxLives - lives))}`}</span>
            <span class="hud-pill ${streak >= 2 ? 'streak-hot' : ''}">🔥 Racha ${streak}</span>
            <span class="hud-pill">⭐ ${totalScoreDisplay}</span>
          </div>
        </div>

        ${isTeamMode ? `
          <div class="team-scoreboard">
            ${teams.map((t, i) => `
              <div class="team-card ${i === activeTeamIdx ? 'active-turn' : ''}">
                <div>
                  <div style="font-weight:800;font-size:0.9rem;">${escapeHtml(t.name)}</div>
                  <div style="font-size:0.75rem;color:var(--primary);font-weight:800;">${i === activeTeamIdx ? '👉 ¡Su turno!' : 'En espera'}</div>
                </div>
                <strong style="font-size:1.15rem;">${t.score}</strong>
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="arena-card">
          <div class="mascot-banner">
            <div class="mascot-avatar">🎵</div>
            <div style="flex:1;">
              <div style="font-family:var(--font-display);font-size:1.2rem;font-weight:700;">${escapeHtml(round.prompt)}</div>
              ${round.hint ? `
                <button type="button" class="btn btn-secondary btn-sm" id="btn-show-hint" style="margin-top:6px;">💡 Ver pista de Batuta</button>
                <div id="hint-text" class="hidden" style="margin-top:6px;font-size:0.88rem;color:var(--primary-dark);font-weight:700;">
                  💬 ${escapeHtml(round.hint)}
                </div>
              ` : ''}
            </div>
          </div>

          <div id="round-stage"></div>
          <div id="round-feedback"></div>
        </div>
      </div>
    `;

    container.querySelector('#ar-quit').addEventListener('click', () => {
      cleanupListeners();
      callbacks.onExit();
    });

    const hintBtn = container.querySelector('#btn-show-hint');
    if (hintBtn) {
      hintBtn.addEventListener('click', () => {
        container.querySelector('#hint-text').classList.remove('hidden');
        hintBtn.classList.add('hidden');
      });
    }

    const stage = container.querySelector('#round-stage');
    const feedbackHost = container.querySelector('#round-feedback');

    function showRoundOutcome(isCorrect, message) {
      roundAnswered = true;
      const isGameOver = maxLives > 0 && lives <= 0;
      const nextLabel = isGameOver
        ? 'Ver Resultados'
        : roundIdx + 1 >= game.rounds.length
          ? '🏆 ¡Ver Premio Final!'
          : 'Siguiente Ronda →';

      feedbackHost.innerHTML = `
        <div class="feedback-banner ${isCorrect ? 'success' : 'error'}">
          <span>${isCorrect ? '🎉 ' : '💫 '}${escapeHtml(message)}</span>
          <button type="button" class="btn ${isCorrect ? 'btn-success' : 'btn-primary'}" id="btn-next-round">${nextLabel}</button>
        </div>
      `;
      feedbackHost.querySelector('#btn-next-round').addEventListener('click', advanceNextRound);
    }

    if (round.mechanic === 'rhythm_echo') {
      playRhythmRound(stage, round, showRoundOutcome);
    } else if (round.mechanic === 'melody_quest') {
      playMelodyRound(stage, round, showRoundOutcome);
    } else if (round.mechanic === 'harmony_lab') {
      playHarmonyRound(stage, round, showRoundOutcome);
    } else {
      playTriviaRound(stage, round, showRoundOutcome);
    }
  }

  function playRhythmRound(stage, round, onOutcome) {
    const figures = round.figures || ['quarter', 'quarter', 'eighth_pair', 'quarter'];
    const bpm = round.bpm || 90;

    if (round.subMode === 'tap') {
      // Interactive Tap-Along rhythm round
      const expectedHits = [];
      let cursorBeat = 0;
      figures.forEach(fId => {
        const fig = RHYTHM_FIGURES[fId] || RHYTHM_FIGURES.quarter;
        if (fId === 'quarter' || fId === 'half') {
          expectedHits.push(cursorBeat);
        } else if (fId === 'eighth_pair') {
          expectedHits.push(cursorBeat);
          expectedHits.push(cursorBeat + 0.5);
        }
        cursorBeat += fig.beats;
      });
      const totalBeats = cursorBeat;
      const beatMs = (60 / bpm) * 1000;

      stage.innerHTML = `
        <div style="text-align:center;">
          ${renderRhythmSequenceBadge(figures)}
          <div class="beat-lights" id="tap-lights">
            ${figures.map((f, i) => `
              <div class="beat-light ${f !== 'rest' ? 'has-hit' : ''}" data-light="${i}">
                ${RHYTHM_FIGURES[f]?.syllable || 'TA'}
              </div>
            `).join('')}
          </div>
          <div id="tap-status" style="font-weight:800;font-size:1.05rem;min-height:28px;color:var(--primary);">
            Escucha primero o pulsa "¡Iniciar y Tocar!"
          </div>
          <button type="button" class="tap-pad-btn" id="tap-pad" disabled>
            <span>🥁</span>
            <span>TOCA AQUÍ</span>
            <small style="font-size:0.75rem;opacity:0.9;">(o Barra Espaciadora)</small>
          </button>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" id="tap-listen">🔊 Escuchar Ejemplo</button>
            <button type="button" class="btn btn-primary btn-lg" id="tap-start">▶ ¡Iniciar y Tocar!</button>
          </div>
        </div>
      `;

      const statusEl = stage.querySelector('#tap-status');
      const pad = stage.querySelector('#tap-pad');
      const lights = stage.querySelectorAll('[data-light]');
      let tapTimes = [];
      let patternStartPerf = 0;
      let listening = false;

      const recordTap = () => {
        if (!listening || roundAnswered) return;
        audio.playDrum('kick');
        pad.classList.add('tapped');
        setTimeout(() => pad.classList.remove('tapped'), 100);
        tapTimes.push(performance.now() - patternStartPerf);
      };

      pad.addEventListener('click', recordTap);
      keydownHandler = (e) => {
        if (e.code === 'Space' && !pad.disabled) {
          e.preventDefault();
          recordTap();
        }
      };
      window.addEventListener('keydown', keydownHandler);

      stage.querySelector('#tap-listen').addEventListener('click', () => {
        audio.playRhythmFigures(figures, bpm, (idx) => {
          lights.forEach(l => l.classList.remove('current'));
          if (idx >= 0 && lights[idx]) lights[idx].classList.add('current');
        });
      });

      stage.querySelector('#tap-start').addEventListener('click', () => {
        if (roundAnswered) return;
        tapTimes = [];
        listening = true;
        pad.disabled = false;
        stage.querySelector('#tap-start').disabled = true;

        // 4-beat count-in
        const countInMs = 4 * beatMs;
        patternStartPerf = performance.now() + countInMs;

        audio.playRhythmFigures(figures, bpm, (idx, isCountIn) => {
          lights.forEach(l => l.classList.remove('current'));
          if (isCountIn) {
            const countNum = Math.abs(idx);
            statusEl.textContent = `Prepárate... ${countNum}`;
          } else if (idx >= 0) {
            statusEl.textContent = '¡AHORA TOCA AL COMPÁS! 🥁';
            if (lights[idx]) lights[idx].classList.add('current');
          }
        }, () => {
          listening = false;
          pad.disabled = true;
          lights.forEach(l => l.classList.remove('current'));

          // Evaluate taps against expectedHits in ms (generous 260ms tolerance for 8-11 yr olds)
          const expectedMs = expectedHits.map(b => b * beatMs);
          let matched = 0;
          const used = new Set();
          for (const target of expectedMs) {
            let bestIdx = -1;
            let bestDiff = 260;
            tapTimes.forEach((t, ti) => {
              if (used.has(ti)) return;
              const diff = Math.abs(t - target);
              if (diff <= bestDiff) {
                bestDiff = diff;
                bestIdx = ti;
              }
            });
            if (bestIdx >= 0) {
              used.add(bestIdx);
              matched++;
            }
          }

          const extraTapsPenalty = Math.max(0, tapTimes.length - expectedMs.length - 1);
          const ratio = expectedMs.length === 0 ? 1 : Math.max(0, (matched - extraTapsPenalty * 0.5) / expectedMs.length);
          const pct = Math.round(ratio * 100);
          if (pct >= 65) {
            const pts = awardSuccess(pct >= 90 ? 1.2 : 1);
            onOutcome(true, `¡Gran pulso! Acertaste el ${pct}% de los golpes (+${pts} pts).`);
          } else {
            registerMistake();
            onOutcome(false, `Acertaste ${matched} de ${expectedMs.length} golpes (${pct}%). ¡Sigue sintiendo el pulso!`);
          }
        }, true);
      });
      return;
    }

    if (round.subMode === 'quiz') {
      // Generate 2 plausible distractors
      const allFigs = ['quarter', 'eighth_pair', 'rest', 'half'];
      const makeDistractor = () => {
        const copy = [...figures];
        const pos = Math.floor(Math.random() * copy.length);
        const alt = allFigs.filter(f => f !== copy[pos]);
        copy[pos] = alt[Math.floor(Math.random() * alt.length)];
        return copy;
      };
      const choices = [figures];
      while (choices.length < 3) {
        const d = makeDistractor();
        if (!choices.some(c => JSON.stringify(c) === JSON.stringify(d))) {
          choices.push(d);
        }
      }
      // Shuffle choices while tracking correct index
      const indexed = choices.map((c, i) => ({ pattern: c, isCorrect: i === 0 }))
        .sort(() => Math.random() - 0.5);

      stage.innerHTML = `
        <div style="text-align:center;">
          <button type="button" class="btn btn-primary btn-lg" id="rq-play">🔊 Escuchar Ritmo</button>
          <div class="options-grid" style="margin-top:20px;">
            ${indexed.map((item, idx) => `
              <button type="button" class="option-btn" data-rq-opt="${idx}">
                <span style="font-size:0.82rem;color:var(--text-muted);">Opción ${idx + 1}</span>
                ${renderRhythmSequenceBadge(item.pattern)}
              </button>
            `).join('')}
          </div>
        </div>
      `;

      stage.querySelector('#rq-play').addEventListener('click', () => {
        audio.playRhythmFigures(figures, bpm);
      });
      stage.querySelectorAll('[data-rq-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (roundAnswered) return;
          const idx = Number(btn.dataset.rqOpt);
          const item = indexed[idx];
          stage.querySelectorAll('[data-rq-opt]').forEach(b => { b.disabled = true; });
          if (item.isCorrect) {
            btn.classList.add('correct');
            const pts = awardSuccess();
            onOutcome(true, `¡Oído rítmico perfecto! +${pts} puntos.`);
          } else {
            btn.classList.add('wrong');
            const correctIdx = indexed.findIndex(x => x.isCorrect);
            stage.querySelector(`[data-rq-opt="${correctIdx}"]`)?.classList.add('correct');
            registerMistake();
            onOutcome(false, 'Ese patrón sonaba distinto. ¡Fíjate en las corcheas y silencios!');
          }
        });
      });
      return;
    }

    // Default: 'build' (Listen and reconstruct pattern)
    let userPattern = Array(figures.length).fill('quarter');
    const figOrder = ['quarter', 'eighth_pair', 'rest', 'half'];

    function renderBuild() {
      stage.innerHTML = `
        <div style="text-align:center;">
          <button type="button" class="btn btn-primary btn-lg" id="rb-play">🔊 Escuchar Patrón Objetivo</button>
          <p style="font-size:0.88rem;color:var(--text-muted);margin:14px 0 6px;">
            Haz clic en cada tarjeta para elegir la figura correcta:
          </p>
          <div class="rhythm-slots">
            ${userPattern.map((fId, idx) => {
              const fig = RHYTHM_FIGURES[fId];
              return `
                <button type="button" class="rhythm-slot-btn active" data-rb-slot="${idx}">
                  ${renderRhythmFigureSVG(fId, 40, '#9a3412')}
                  <span>${fig.name}</span>
                  <small>${fig.syllable}</small>
                </button>
              `;
            }).join('')}
          </div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px;">
            <button type="button" class="btn btn-secondary" id="rb-preview-mine">▶ Escuchar el Mío</button>
            <button type="button" class="btn btn-success btn-lg" id="rb-check">✅ Comprobar Ritmo</button>
          </div>
        </div>
      `;

      stage.querySelector('#rb-play').addEventListener('click', () => audio.playRhythmFigures(figures, bpm));
      stage.querySelector('#rb-preview-mine').addEventListener('click', () => audio.playRhythmFigures(userPattern, bpm));
      stage.querySelectorAll('[data-rb-slot]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (roundAnswered) return;
          const idx = Number(btn.dataset.rbSlot);
          userPattern[idx] = figOrder[(figOrder.indexOf(userPattern[idx]) + 1) % figOrder.length];
          renderBuild();
        });
      });
      stage.querySelector('#rb-check').addEventListener('click', () => {
        if (roundAnswered) return;
        const ok = userPattern.every((f, i) => f === figures[i]);
        if (ok) {
          const pts = awardSuccess();
          onOutcome(true, `¡Patrón exacto! +${pts} puntos.`);
        } else {
          registerMistake();
          const answerStr = figures.map(f => RHYTHM_FIGURES[f]?.syllable).join(' - ');
          onOutcome(false, `Casi lo logras. El patrón correcto era: ${answerStr}.`);
        }
      });
    }
    renderBuild();
  }

  function playMelodyRound(stage, round, onOutcome) {
    const notes = round.notes || ['C4', 'E4', 'G4'];
    const bpm = round.bpm || 95;

    if (round.subMode === 'contour') {
      const targetContour = describeContour(notes);
      const options = [
        { id: 'up', icon: '⬆️', label: 'Sube (de grave a agudo)' },
        { id: 'down', icon: '⬇️', label: 'Baja (de agudo a grave)' },
        { id: 'wave', icon: '〰️', label: 'Sube y baja (ondulada)' },
      ];
      stage.innerHTML = `
        <div style="text-align:center;">
          <button type="button" class="btn btn-primary btn-lg" id="mc-play">🔊 Escuchar Melodía</button>
          <div class="options-grid" style="margin-top:20px;">
            ${options.map(o => `
              <button type="button" class="option-btn" data-mc-opt="${o.id}">
                <span style="font-size:2rem;">${o.icon}</span>
                <span>${o.label}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      stage.querySelector('#mc-play').addEventListener('click', () => audio.playMelody(notes, bpm));
      stage.querySelectorAll('[data-mc-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (roundAnswered) return;
          const picked = btn.dataset.mcOpt;
          const effectiveTarget = targetContour === 'equal' ? 'wave' : targetContour;
          stage.querySelectorAll('[data-mc-opt]').forEach(b => { b.disabled = true; });
          if (picked === effectiveTarget) {
            btn.classList.add('correct');
            const pts = awardSuccess();
            onOutcome(true, `¡Excelente oído! Reconociste la dirección de la melodía (+${pts} pts).`);
          } else {
            btn.classList.add('wrong');
            stage.querySelector(`[data-mc-opt="${effectiveTarget}"]`)?.classList.add('correct');
            registerMistake();
            onOutcome(false, 'Escucha de nuevo cómo cambian las alturas de las notas.');
          }
        });
      });
      return;
    }

    if (round.subMode === 'complete') {
      const mIdx = Math.min(notes.length - 1, Math.max(0, round.missingIndex ?? notes.length - 1));
      const answerId = notes[mIdx];
      const pool = WHITE_NOTES.filter(n => n.id !== answerId).sort(() => Math.random() - 0.5).slice(0, 3);
      const choices = [NOTE_MAP[answerId] || WHITE_NOTES[0], ...pool].sort(() => Math.random() - 0.5);

      stage.innerHTML = `
        <div style="text-align:center;">
          <div class="staff-card" style="margin-bottom:14px;">
            ${renderStaffSVG(notes, { mysteryIndex: mIdx })}
          </div>
          <button type="button" class="btn btn-primary btn-lg" id="mcomp-play">🔊 Escuchar Melodía Completa</button>
          <p style="font-size:0.88rem;color:var(--text-muted);margin:14px 0 4px;">
            ¿Qué nota va en el signo <strong>?</strong> del pentagrama?
          </p>
          <div class="options-grid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));">
            ${choices.map(n => `
              <button type="button" class="option-btn" data-mcomp-note="${n.id}">
                <span class="note-dot" style="width:42px;height:42px;border-radius:50%;background:${n.color};color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.05rem;">${n.solfege}</span>
                <span>Nota ${n.solfege}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;

      stage.querySelector('#mcomp-play').addEventListener('click', () => audio.playMelody(notes, bpm));
      stage.querySelectorAll('[data-mcomp-note]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (roundAnswered) return;
          const picked = btn.dataset.mcompNote;
          audio.playNote(picked, 0.5);
          stage.querySelectorAll('[data-mcomp-note]').forEach(b => { b.disabled = true; });
          if (picked === answerId) {
            btn.classList.add('correct');
            const pts = awardSuccess();
            onOutcome(true, `¡Acertaste! La nota misteriosa era ${NOTE_MAP[answerId].solfege} (+${pts} pts).`);
          } else {
            btn.classList.add('wrong');
            stage.querySelector(`[data-mcomp-note="${answerId}"]`)?.classList.add('correct');
            registerMistake();
            onOutcome(false, `La nota correcta era ${NOTE_MAP[answerId].solfege}.`);
          }
        });
      });
      return;
    }

    // Default: 'echo' (Listen and play back on colorful piano)
    let userNotes = [];
    const hasSharps = notes.some(n => NOTE_MAP[n]?.isSharp);

    function renderEcho() {
      stage.innerHTML = `
        <div style="text-align:center;">
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" class="btn btn-primary btn-lg" id="mecho-play">🔊 Escuchar Melodía (${notes.length} notas)</button>
            <button type="button" class="btn btn-secondary" id="mecho-undo">⌫ Borrar última</button>
          </div>
          <div class="melody-strip" style="justify-content:center;margin-bottom:14px;">
            ${Array.from({ length: notes.length }).map((_, i) => {
              const nId = userNotes[i];
              if (!nId) {
                return `<span class="badge badge-age" style="padding:8px 14px;">${i + 1}. ___</span>`;
              }
              const note = NOTE_MAP[nId];
              return `<span class="note-pill" style="background:${note.color};">${note.solfege}</span>`;
            }).join('')}
          </div>
          <div id="mecho-piano"></div>
          ${userNotes.length === notes.length ? `
            <button type="button" class="btn btn-success btn-lg" id="mecho-check" style="margin-top:14px;">✅ Comprobar Melodía</button>
          ` : ''}
        </div>
      `;

      const pianoMount = stage.querySelector('#mecho-piano');
      renderPiano(pianoMount, {
        includeSharps: hasSharps,
        showSolfege: true,
        onNoteClick: (noteId) => {
          if (roundAnswered) return;
          if (userNotes.length < notes.length) {
            userNotes.push(noteId);
            renderEcho();
          }
        },
      });

      stage.querySelector('#mecho-play').addEventListener('click', () => {
        audio.playMelody(notes, bpm, (stepIdx, nId) => {
          // Light up only the first note as visual anchor for 8-11 year olds
          if (stepIdx === 0 && nId) flashPianoKey(pianoMount, nId, 380);
        });
      });

      stage.querySelector('#mecho-undo').addEventListener('click', () => {
        if (roundAnswered || userNotes.length === 0) return;
        userNotes.pop();
        renderEcho();
      });

      const checkBtn = stage.querySelector('#mecho-check');
      if (checkBtn) {
        checkBtn.addEventListener('click', () => {
          if (roundAnswered) return;
          const ok = userNotes.every((n, i) => n === notes[i]);
          if (ok) {
            const pts = awardSuccess();
            onOutcome(true, `¡Melodía tocada a la perfección! +${pts} puntos.`);
          } else {
            registerMistake();
            const answerNames = notes.map(n => NOTE_MAP[n]?.solfege || n).join(' - ');
            onOutcome(false, `La melodía correcta era: ${answerNames}.`);
          }
        });
      }
    }
    renderEcho();
  }

  function playHarmonyRound(stage, round, onOutcome) {
    const targetNotes = round.targetNotes || buildTriadNotes(round.rootNote || 'C4', round.quality || 'major');
    const rootNote = round.rootNote || targetNotes[0];
    const quality = round.quality || 'major';

    if (round.subMode === 'emotion_quiz') {
      const options = [
        { id: 'major', icon: '☀️', label: 'Acorde Mayor (Alegre y brillante)' },
        { id: 'minor', icon: '🌙', label: 'Acorde Menor (Misterioso o suave)' },
        { id: 'diminished', icon: '⚡', label: 'Acorde Disminuido (Suspenso / Tensión)' },
      ];
      stage.innerHTML = `
        <div style="text-align:center;">
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-lg" id="hq-play-both">🔊 Escuchar Acorde</button>
            <button type="button" class="btn btn-secondary" id="hq-play-arp">🎹 Escuchar Nota por Nota</button>
          </div>
          <div class="options-grid" style="margin-top:20px;">
            ${options.map(o => `
              <button type="button" class="option-btn" data-hq-opt="${o.id}">
                <span style="font-size:2rem;">${o.icon}</span>
                <span>${o.label}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;

      stage.querySelector('#hq-play-both').addEventListener('click', () => audio.playChord(targetNotes, 'block', rootNote));
      stage.querySelector('#hq-play-arp').addEventListener('click', () => audio.playChord(targetNotes, 'arpeggio', rootNote));

      stage.querySelectorAll('[data-hq-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          if (roundAnswered) return;
          const picked = btn.dataset.hqOpt;
          stage.querySelectorAll('[data-hq-opt]').forEach(b => { b.disabled = true; });
          if (picked === quality) {
            btn.classList.add('correct');
            const pts = awardSuccess();
            onOutcome(true, `¡Bravo! Identificaste el acorde ${CHORD_QUALITIES[quality].name} (+${pts} pts).`);
          } else {
            btn.classList.add('wrong');
            stage.querySelector(`[data-hq-opt="${quality}"]`)?.classList.add('correct');
            registerMistake();
            onOutcome(false, `Este acorde era ${CHORD_QUALITIES[quality].name} (${CHORD_QUALITIES[quality].mood}).`);
          }
        });
      });
      return;
    }

    // Default: 'build_chord'
    let selected = [];
    const hasSharps = targetNotes.some(n => NOTE_MAP[n]?.isSharp);

    function renderBuildChord() {
      stage.innerHTML = `
        <div style="text-align:center;">
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" class="btn btn-primary btn-lg" id="hb-play-target">🔊 Escuchar Acorde Objetivo</button>
            <button type="button" class="btn btn-secondary" id="hb-play-mine">🎹 Probar Mis Notas</button>
          </div>
          <div class="melody-strip" style="justify-content:center;margin-bottom:14px;">
            <span style="font-weight:800;font-size:0.9rem;margin-right:6px;">Notas elegidas (${selected.length}/${targetNotes.length}):</span>
            ${selected.length === 0
              ? '<span style="color:var(--text-muted);font-size:0.88rem;">Toca las teclas en el piano</span>'
              : selected.map(nId => `<span class="note-pill" style="background:${NOTE_MAP[nId].color};">${NOTE_MAP[nId].solfege}</span>`).join('')}
          </div>
          <div id="hb-piano"></div>
          <button type="button" class="btn btn-success btn-lg" id="hb-check" style="margin-top:14px;" ${selected.length < targetNotes.length ? 'disabled' : ''}>
            ✅ Comprobar Acorde
          </button>
        </div>
      `;

      renderPiano(stage.querySelector('#hb-piano'), {
        includeSharps: hasSharps,
        showSolfege: true,
        selectedNotes: selected,
        onNoteClick: (noteId) => {
          if (roundAnswered) return;
          if (selected.includes(noteId)) {
            selected = selected.filter(n => n !== noteId);
          } else if (selected.length < targetNotes.length) {
            selected.push(noteId);
          } else {
            showToast(`Ya elegiste ${targetNotes.length} notas. Toca una seleccionada para cambiarla.`);
          }
          renderBuildChord();
        },
      });

      stage.querySelector('#hb-play-target').addEventListener('click', () => audio.playChord(targetNotes, 'both', rootNote));
      stage.querySelector('#hb-play-mine').addEventListener('click', () => {
        if (selected.length) audio.playChord(selected, 'block');
      });
      stage.querySelector('#hb-check').addEventListener('click', () => {
        if (roundAnswered) return;
        const s1 = [...selected].sort().join(',');
        const s2 = [...targetNotes].sort().join(',');
        if (s1 === s2) {
          audio.playChord(targetNotes, 'both', rootNote);
          const pts = awardSuccess();
          onOutcome(true, `¡Acorde perfecto! Suena en armonía (+${pts} pts).`);
        } else {
          registerMistake();
          const ans = targetNotes.map(n => NOTE_MAP[n]?.solfege).join(' - ');
          onOutcome(false, `Las notas del acorde eran: ${ans}.`);
        }
      });
    }
    renderBuildChord();
  }

  function playTriviaRound(stage, round, onOutcome) {
    const att = round.audioAttachment || { type: 'none' };
    stage.innerHTML = `
      <div style="text-align:center;">
        ${att.type !== 'none' ? `
          <button type="button" class="btn btn-primary btn-lg" id="tv-play-audio" style="margin-bottom:14px;">
            🔊 Escuchar Pista de Audio
          </button>
        ` : ''}
        <div class="options-grid">
          ${round.options.map((opt, idx) => `
            <button type="button" class="option-btn" data-tv-opt="${idx}">
              <span class="badge badge-age">Opción ${idx + 1}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    const playBtn = stage.querySelector('#tv-play-audio');
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (att.type === 'rhythm') audio.playRhythmFigures(att.figures || ['quarter'], att.bpm || 90);
        else if (att.type === 'melody') audio.playMelody(att.notes || ['C4', 'E4', 'G4'], att.bpm || 95);
        else if (att.type === 'chord') audio.playChord(buildTriadNotes(att.rootNote || 'C4', att.quality || 'major'), 'both', att.rootNote || 'C4');
      });
    }

    stage.querySelectorAll('[data-tv-opt]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (roundAnswered) return;
        const idx = Number(btn.dataset.tvOpt);
        stage.querySelectorAll('[data-tv-opt]').forEach(b => { b.disabled = true; });
        if (idx === round.correctIndex) {
          btn.classList.add('correct');
          const pts = awardSuccess();
          onOutcome(true, `¡Respuesta correcta! +${pts} puntos.`);
        } else {
          btn.classList.add('wrong');
          stage.querySelector(`[data-tv-opt="${round.correctIndex}"]`)?.classList.add('correct');
          registerMistake();
          onOutcome(false, `La respuesta correcta era: ${round.options[round.correctIndex]}.`);
        }
      });
    });
  }

  function renderSummary() {
    const accuracy = Math.round((correctCount / Math.max(1, game.rounds.length)) * 100);
    const stars = accuracy >= 85 ? 3 : accuracy >= 50 ? 2 : 1;
    const sortedTeams = [...teams].sort((a, b) => b.score - a.score);
    const finalScore = isTeamMode ? sortedTeams[0].score : soloScore;
    const winnerLabel = isTeamMode ? sortedTeams[0].name : 'Estudiante';

    const { newlyUnlocked } = recordGameSession({
      game,
      score: finalScore,
      accuracy,
      maxStreak,
      isTeamMode,
      winnerLabel,
    });

    if (callbacks.onProgressUpdated) callbacks.onProgressUpdated();

    if (accuracy >= 50) {
      audio.playVictory();
      launchConfetti(2800);
    }

    container.innerHTML = `
      <div style="max-width:740px;margin:0 auto;">
        <div class="arena-card" style="text-align:center;">
          <div style="font-size:3rem;margin-bottom:6px;">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
          <h1 style="font-family:var(--font-display);margin:0 0 8px;">
            ${maxLives > 0 && lives <= 0 ? '¡Buen intento! A seguir practicando' : '¡Concierto Completado!'}
          </h1>
          <p style="font-size:1.05rem;color:var(--primary-dark);font-weight:800;margin:0 0 18px;">
            ${escapeHtml(game.settings?.rewardMessage || '¡Gran esfuerzo musical!')}
          </p>

          ${isTeamMode ? `
            <div class="team-scoreboard" style="margin-bottom:20px;text-align:left;">
              ${sortedTeams.map((t, idx) => `
                <div class="team-card ${idx === 0 ? 'active-turn' : ''}">
                  <div>
                    <div style="font-weight:800;">${idx === 0 ? '🏆 ' : ''}${escapeHtml(t.name)}</div>
                    <small style="color:var(--text-muted);">${idx + 1}º lugar</small>
                  </div>
                  <strong style="font-size:1.2rem;">${t.score} pts</strong>
                </div>
              `).join('')}
            </div>
          ` : ''}

          <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-bottom:20px;">
            <span class="hud-pill">⭐ Puntuación: ${finalScore}</span>
            <span class="hud-pill">🎯 Precisión: ${accuracy}%</span>
            <span class="hud-pill">🔥 Mejor Racha: ${maxStreak}</span>
          </div>

          ${newlyUnlocked.length > 0 ? `
            <div style="background:var(--mixed-soft);border:1.5px solid #fde68a;border-radius:14px;padding:14px;margin-bottom:20px;">
              <strong style="display:block;margin-bottom:8px;">🏅 ¡Nuevas Medallas Desbloqueadas!</strong>
              <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
                ${newlyUnlocked.map(id => {
                  const b = ACHIEVEMENTS.find(a => a.id === id);
                  return b ? `<span class="badge badge-mixto">${b.icon} ${b.title}</span>` : '';
                }).join('')}
              </div>
            </div>
          ` : ''}

          <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-lg" id="sum-replay">🔄 Jugar Otra Vez</button>
            <button type="button" class="btn btn-secondary btn-lg" id="sum-exit">📚 Volver a la Biblioteca</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#sum-replay').addEventListener('click', () => {
      phase = 'lobby';
      render();
    });
    container.querySelector('#sum-exit').addEventListener('click', () => {
      callbacks.onExit();
    });
  }

  render();
  return () => cleanupListeners();
}
