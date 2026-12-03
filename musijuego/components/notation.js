import { NOTE_MAP, RHYTHM_FIGURES } from '../theory.js';

/**
 * Generates clean SVG musical rhythm figure icons (Negra, Corcheas, Silencio, Blanca)
 */
export function renderRhythmFigureSVG(figureId, size = 44, color = '#1e2433') {
  if (figureId === 'quarter') {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-label="Negra">
        <ellipse cx="19" cy="34" rx="7" ry="5" transform="rotate(-20 19 34)" fill="${color}" />
        <line x1="25" y1="32" x2="25" y2="10" stroke="${color}" stroke-width="3" stroke-linecap="round" />
      </svg>`;
  }
  if (figureId === 'eighth_pair') {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-label="Corcheas">
        <ellipse cx="13" cy="35" rx="6" ry="4.5" transform="rotate(-20 13 35)" fill="${color}" />
        <ellipse cx="33" cy="35" rx="6" ry="4.5" transform="rotate(-20 33 35)" fill="${color}" />
        <line x1="18" y1="33" x2="18" y2="12" stroke="${color}" stroke-width="2.8" stroke-linecap="round" />
        <line x1="38" y1="33" x2="38" y2="12" stroke="${color}" stroke-width="2.8" stroke-linecap="round" />
        <line x1="18" y1="12" x2="38" y2="12" stroke="${color}" stroke-width="5" stroke-linecap="round" />
      </svg>`;
  }
  if (figureId === 'half') {
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-label="Blanca">
        <ellipse cx="19" cy="34" rx="7" ry="5" transform="rotate(-20 19 34)" fill="none" stroke="${color}" stroke-width="2.8" />
        <line x1="25" y1="32" x2="25" y2="10" stroke="${color}" stroke-width="3" stroke-linecap="round" />
      </svg>`;
  }
  // Quarter rest
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-label="Silencio de negra">
      <path d="M21 11 L27 18 L20 24 L27 31 C22 32 20 36 24 39" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>`;
}

export function renderRhythmSequenceBadge(figures) {
  return `
    <div style="display:flex;align-items:center;justify-content:center;gap:4px;flex-wrap:wrap;">
      ${figures.map(figId => {
        const fig = RHYTHM_FIGURES[figId] || RHYTHM_FIGURES.quarter;
        return `<div style="display:flex;flex-direction:column;align-items:center;padding:4px 6px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;">
          ${renderRhythmFigureSVG(figId, 34)}
          <span style="font-size:0.68rem;font-weight:800;color:#64748b;">${fig.syllable}</span>
        </div>`;
      }).join('')}
    </div>
  `;
}

/**
 * Generates an SVG treble staff (pentagrama) with Boomwhacker-colored notes for kids 8-11.
 * staffPos: 0=C4 (middle C ledger line), 1=D4, 2=E4 (bottom line), 3=F4, 4=G4, 5=A4, 6=B4, 7=C5
 */
export function renderStaffSVG(noteIds, options = {}) {
  const {
    highlightIndex = -1,
    mysteryIndex = -1,
    showLabels = true,
    width = 460,
    height = 132,
  } = options;

  const lineSpacing = 12;
  const bottomLineY = 90; // E4 line (staffPos 2)
  const stepY = lineSpacing / 2; // 6px per diatonic step

  // Y position from staffPos: staffPos 2 -> bottomLineY (90)
  const getNoteY = (staffPos) => bottomLineY - (staffPos - 2) * stepY;

  const lines = [0, 1, 2, 3, 4].map(i => {
    const y = bottomLineY - i * lineSpacing;
    return `<line x1="20" y1="${y}" x2="${width - 16}" y2="${y}" stroke="#94a3b8" stroke-width="1.6" />`;
  }).join('');

  const startX = 78;
  const count = Math.max(1, noteIds.length);
  const availWidth = Math.max(140, width - startX - 30);
  const spacing = Math.min(62, availWidth / count);

  const notesMarkup = noteIds.map((id, idx) => {
    const x = startX + idx * spacing + spacing * 0.35;
    const isMystery = idx === mysteryIndex;
    const isHighlighted = idx === highlightIndex;

    if (isMystery) {
      return `
        <g>
          <circle cx="${x}" cy="${bottomLineY - 2 * stepY}" r="12" fill="#334155" stroke="#94a3b8" stroke-dasharray="3 2" stroke-width="2" />
          <text x="${x}" y="${bottomLineY - 2 * stepY + 5}" text-anchor="middle" fill="#fff" font-size="14" font-weight="800">?</text>
        </g>`;
    }

    const note = NOTE_MAP[id] || NOTE_MAP.C4;
    const y = getNoteY(note.staffPos);
    const ledger = note.staffPos === 0
      ? `<line x1="${x - 13}" y1="${y}" x2="${x + 13}" y2="${y}" stroke="#64748b" stroke-width="2" />`
      : '';
    const stemUp = note.staffPos < 6;
    const stemX = stemUp ? x + 8 : x - 8;
    const stemY2 = stemUp ? y - 28 : y + 28;
    const glow = isHighlighted
      ? `<circle cx="${x}" cy="${y}" r="15" fill="${note.color}" opacity="0.28" />`
      : '';

    return `
      <g>
        ${glow}
        ${ledger}
        <line x1="${stemX}" y1="${y}" x2="${stemX}" y2="${stemY2}" stroke="#1e2433" stroke-width="2.2" stroke-linecap="round" />
        <ellipse cx="${x}" cy="${y}" rx="9" ry="6.8" transform="rotate(-15 ${x} ${y})" fill="${note.color}" stroke="#1e2433" stroke-width="1.5" />
        ${note.isSharp ? `<text x="${x - 17}" y="${y + 5}" font-size="14" font-weight="800" fill="#1e2433">♯</text>` : ''}
        ${showLabels ? `<text x="${x}" y="${height - 8}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${note.color}">${note.solfege}</text>` : ''}
      </g>`;
  }).join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" width="100%" style="max-width:${width}px;height:auto;" aria-label="Pentagrama musical">
      ${lines}
      <!-- Clef symbol -->
      <text x="26" y="88" font-size="54" fill="#475569" font-family="serif">𝄞</text>
      ${notesMarkup}
    </svg>
  `;
}
