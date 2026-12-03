import { DIATONIC_CHORDS_C, CHORD_QUALITIES, NOTE_MAP } from './theory.js';
import { audio } from './audio.js';
import { renderStaffSVG } from './components/notation.js';
import { renderPiano } from './components/piano.js';

export function renderToolboxView(container) {
  let recentNotes = ['C4', 'E4', 'G4'];
  let chordMode = 'both';
  let seqPlaying = false;
  let seqBpm = 96;
  let tracks = {
    kick:  [true, false, false, false, true, false, false, false],
    snare: [false, false, true, false, false, false, true, false],
    hihat: [true, true, true, true, true, true, true, true],
  };

  function cleanup() {
    seqPlaying = false;
    audio.stopAllScheduled();
  }

  function render() {
    container.innerHTML = `
      <div class="toolbar-row" style="margin-bottom:16px;">
        <div>
          <h2 style="font-family:var(--font-display);margin:0;">🎹 Pizarra Musical Interactiva</h2>
          <p style="margin:4px 0 0;color:var(--text-muted);font-size:0.92rem;">
            Herramientas en vivo para explicar melodía, ritmo y armonía en tu clase o proyector.
          </p>
        </div>
        <div class="toolbar-actions">
          <label style="font-size:0.85rem;font-weight:800;">Timbre:</label>
          <select id="tb-instrument" class="form-select" style="width:auto;">
            <option value="marimba" ${audio.instrument === 'marimba' ? 'selected' : ''}>🪵 Marimba</option>
            <option value="piano" ${audio.instrument === 'piano' ? 'selected' : ''}>🎹 Piano</option>
            <option value="bell" ${audio.instrument === 'bell' ? 'selected' : ''}>🔔 Campana</option>
          </select>
        </div>
      </div>

      <!-- 1. Piano + Live Staff -->
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">🎼 Piano y Pentagrama en Vivo</h3>
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-primary btn-sm" id="tb-play-recent">▶ Tocar Secuencia</button>
            <button type="button" class="btn btn-secondary btn-sm" id="tb-clear-recent">Limpiar</button>
          </div>
        </div>
        <div class="staff-card" id="tb-staff-box" style="margin-bottom:14px;">
          ${renderStaffSVG(recentNotes)}
        </div>
        <div id="tb-piano-box"></div>
      </div>

      <!-- 2. Live Rhythm Sequencer -->
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">🥁 Caja de Ritmos y Metrónomo</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-beat-preset="march">Marcha</button>
            <button type="button" class="btn btn-secondary btn-sm" data-beat-preset="pop">Pop Escolar</button>
            <button type="button" class="btn btn-secondary btn-sm" data-beat-preset="cumbia">Cumbia Fácil</button>
          </div>
        </div>

        <div class="sequencer-box">
          <div class="seq-controls">
            <div style="display:flex;align-items:center;gap:12px;">
              <button type="button" class="btn ${seqPlaying ? 'btn-danger' : 'btn-success'}" id="tb-seq-toggle">
                ${seqPlaying ? '⏹ Detener Ritmo' : '▶ Reproducir Bucle'}
              </button>
              <span style="font-weight:800;font-size:0.9rem;">Tempo: <strong id="tb-bpm-lbl">${seqBpm}</strong> BPM</span>
              <input type="range" id="tb-bpm" min="60" max="140" value="${seqBpm}" />
            </div>
          </div>

          <div class="seq-grid">
            ${[
              { id: 'kick', label: '🥁 Bombo' },
              { id: 'snare', label: '👏 Caja / Palmas' },
              { id: 'hihat', label: '🪵 Clave' },
            ].map(tr => `
              <div class="seq-row">
                <div class="seq-label">${tr.label}</div>
                ${tracks[tr.id].map((on, idx) => `
                  <button type="button"
                    class="seq-step track-${tr.id} ${on ? 'active' : ''} ${idx % 2 === 0 ? 'beat-start' : ''}"
                    data-seq-track="${tr.id}"
                    data-seq-step="${idx}"
                    aria-label="${tr.label} paso ${idx + 1}"></button>
                `).join('')}
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- 3. Harmony Chord Pads -->
      <div class="panel">
        <div class="panel-header">
          <h3 class="panel-title">🎶 Pad de Acordes Básicos (Escala de Do Mayor)</h3>
          <select id="tb-chord-mode" class="form-select" style="width:auto;">
            <option value="both" ${chordMode === 'both' ? 'selected' : ''}>Arpegio + Bloque</option>
            <option value="block" ${chordMode === 'block' ? 'selected' : ''}>Solo Bloque</option>
            <option value="arpeggio" ${chordMode === 'arpeggio' ? 'selected' : ''}>Solo Arpegio</option>
          </select>
        </div>
        <div class="chord-pads-grid">
          ${DIATONIC_CHORDS_C.map(ch => {
            const q = CHORD_QUALITIES[ch.quality];
            return `
              <button type="button" class="chord-pad" data-chord-id="${ch.id}">
                <span class="chord-symbol" style="color:${q.color};">${ch.label}</span>
                <span class="chord-mood">${ch.notes.map(n => NOTE_MAP[n]?.solfege).join(' · ')}</span>
                <div style="font-size:0.74rem;margin-top:4px;font-weight:800;color:var(--text-muted);">${q.name}</div>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    container.querySelector('#tb-instrument').addEventListener('change', e => {
      audio.setInstrument(e.target.value);
    });

    renderPiano(container.querySelector('#tb-piano-box'), {
      includeSharps: true,
      showSolfege: true,
      showKeyHints: true,
      onNoteClick: (noteId) => {
        recentNotes.push(noteId);
        if (recentNotes.length > 7) recentNotes.shift();
        container.querySelector('#tb-staff-box').innerHTML = renderStaffSVG(recentNotes);
      },
    });

    container.querySelector('#tb-play-recent').addEventListener('click', () => {
      if (recentNotes.length) audio.playMelody(recentNotes, 100);
    });
    container.querySelector('#tb-clear-recent').addEventListener('click', () => {
      recentNotes = [];
      container.querySelector('#tb-staff-box').innerHTML = renderStaffSVG(['C4'], { mysteryIndex: 0 });
    });

    // Sequencer controls
    const startLoop = () => {
      audio.playSequencerPattern(tracks, 8, seqBpm, true, (stepIdx) => {
        container.querySelectorAll('.seq-step.playing').forEach(el => el.classList.remove('playing'));
        if (stepIdx >= 0) {
          container.querySelectorAll(`[data-seq-step="${stepIdx}"]`).forEach(el => el.classList.add('playing'));
        }
      });
    };

    container.querySelector('#tb-seq-toggle').addEventListener('click', () => {
      seqPlaying = !seqPlaying;
      if (seqPlaying) {
        startLoop();
      } else {
        audio.stopAllScheduled();
      }
      render();
      if (seqPlaying) startLoop();
    });

    container.querySelector('#tb-bpm').addEventListener('input', e => {
      seqBpm = Number(e.target.value);
      container.querySelector('#tb-bpm-lbl').textContent = seqBpm;
      if (seqPlaying) startLoop();
    });

    container.querySelectorAll('[data-seq-track]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tr = btn.dataset.seqTrack;
        const step = Number(btn.dataset.seqStep);
        tracks[tr][step] = !tracks[tr][step];
        btn.classList.toggle('active', tracks[tr][step]);
      });
    });

    const presets = {
      march: {
        kick:  [true, false, false, false, true, false, false, false],
        snare: [false, false, true, false, false, false, true, false],
        hihat: [true, false, true, false, true, false, true, false],
      },
      pop: {
        kick:  [true, false, false, true, true, false, false, false],
        snare: [false, false, true, false, false, false, true, false],
        hihat: [true, true, true, true, true, true, true, true],
      },
      cumbia: {
        kick:  [true, false, true, false, true, false, true, false],
        snare: [false, true, false, true, false, true, false, true],
        hihat: [true, false, true, true, true, false, true, true],
      },
    };

    container.querySelectorAll('[data-beat-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = presets[btn.dataset.beatPreset];
        if (p) {
          tracks = structuredClone(p);
          render();
          if (seqPlaying) startLoop();
        }
      });
    });

    container.querySelector('#tb-chord-mode').addEventListener('change', e => { chordMode = e.target.value; });
    container.querySelectorAll('[data-chord-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ch = DIATONIC_CHORDS_C.find(c => c.id === btn.dataset.chordId);
        if (!ch) return;
        btn.classList.add('playing');
        setTimeout(() => btn.classList.remove('playing'), 550);
        audio.playChord(ch.notes, chordMode, ch.root);
      });
    });
  }

  render();
  return cleanup;
}
