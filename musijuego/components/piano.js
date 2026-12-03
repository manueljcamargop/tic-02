import { NOTES, WHITE_NOTES } from '../theory.js';
import { audio } from '../audio.js';

/**
 * Renders an interactive colorful piano keyboard inside `container`.
 * Supports click playback, highlighted notes, and selected chord notes.
 */
export function renderPiano(container, options = {}) {
  const {
    includeSharps = true,
    showSolfege = true,
    showKeyHints = false,
    selectedNotes = [],
    activeNoteId = null,
    onNoteClick = null,
  } = options;

  // Position offsets for black keys across 8 white keys (C4..C5)
  const blackPositions = {
    'C#4': 9.2,
    'D#4': 21.8,
    'F#4': 46.8,
    'G#4': 59.3,
    'A#4': 71.8,
  };

  const whiteHtml = WHITE_NOTES.map(n => {
    const isSelected = selectedNotes.includes(n.id);
    const isActive = activeNoteId === n.id;
    return `
      <button type="button"
        class="piano-key-white ${isSelected ? 'selected-chord' : ''} ${isActive ? 'active-note' : ''}"
        data-note="${n.id}"
        aria-label="Nota ${n.solfege}">
        ${showSolfege ? `<span class="note-dot" style="background:${n.color};">${n.solfege}</span>` : ''}
        ${showKeyHints ? `<span class="key-hint">${n.keyHint}</span>` : ''}
      </button>`;
  }).join('');

  const blackHtml = includeSharps
    ? NOTES.filter(n => n.isSharp).map(n => {
        const left = blackPositions[n.id] || 10;
        const isSelected = selectedNotes.includes(n.id);
        const isActive = activeNoteId === n.id;
        return `
          <button type="button"
            class="piano-key-black ${isSelected ? 'selected-chord' : ''} ${isActive ? 'active-note' : ''}"
            data-note="${n.id}"
            style="left:${left}%;"
            aria-label="Nota ${n.solfege}">
            ${showSolfege ? n.solfege : ''}
          </button>`;
      }).join('')
    : '';

  container.innerHTML = `
    <div class="piano-wrapper">
      <div class="piano-keys">
        ${whiteHtml}
        ${blackHtml}
      </div>
    </div>`;

  container.querySelectorAll('[data-note]').forEach(btn => {
    btn.addEventListener('click', () => {
      const noteId = btn.dataset.note;
      audio.playNote(noteId, 0.55);
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 150);
      if (onNoteClick) onNoteClick(noteId);
    });
  });
}

export function flashPianoKey(container, noteId, durationMs = 300) {
  if (!container || !noteId) return;
  const el = container.querySelector(`[data-note="${noteId}"]`);
  if (!el) return;
  el.classList.add('active-note');
  setTimeout(() => el.classList.remove('active-note'), durationMs);
}
