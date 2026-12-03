import { audio } from './audio.js';
import { ACHIEVEMENTS } from './presets.js';
import { getAllGames, getGameById, upsertCustomGame, deleteCustomGame, loadProgress, resetProgress } from './storage.js';
import { renderStudioView, createBlankGame } from './studio.js';
import { renderPlayerView } from './player.js';
import { renderToolboxView } from './toolbox.js';
import { TOPIC_META, escapeHtml, uid, showToast, openModal, closeModal } from './utils.js';

let currentView = 'library';
let activeFilter = 'all';
let viewCleanup = null;
let rootEl = null;
let activeGoFn = null;

function ensureOverlays() {
  if (!document.getElementById('confetti-canvas')) {
    const c = document.createElement('canvas');
    c.id = 'confetti-canvas';
    c.className = 'mj-confetti-canvas';
    c.setAttribute('aria-hidden', 'true');
    document.body.appendChild(c);
  }
  if (!document.getElementById('toast-container')) {
    const t = document.createElement('div');
    t.id = 'toast-container';
    t.className = 'mj-toast-container';
    t.setAttribute('aria-live', 'polite');
    document.body.appendChild(t);
  }
  if (!document.getElementById('modal-backdrop')) {
    const m = document.createElement('div');
    m.id = 'modal-backdrop';
    m.className = 'mj-modal-backdrop hidden';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.innerHTML = '<div id="modal-box" class="mj-modal-box"></div>';
    document.body.appendChild(m);
  }
}

function getLevelInfo(xp) {
  if (xp >= 1000) return { name: 'Maestro Director de Orquesta', icon: '👑', next: 2000 };
  if (xp >= 500) return { name: 'Compositor Estelar', icon: '🌟', next: 1000 };
  if (xp >= 200) return { name: 'Explorador Sonoro', icon: '🧭', next: 500 };
  return { name: 'Aprendiz Musical', icon: '🎵', next: 200 };
}

function mount(container) {
  ensureOverlays();
  rootEl = container;
  if (viewCleanup) {
    viewCleanup();
    viewCleanup = null;
  }

  container.innerHTML = `
    <div class="mj-subbar">
      <div class="mj-nav" role="tablist" aria-label="Secciones de MusiJuego">
        <button type="button" class="nav-btn active" data-mj-view="library">🎮 Biblioteca de Juegos</button>
        <button type="button" class="nav-btn" data-mj-view="studio">🛠️ Crear Mi Juego</button>
        <button type="button" class="nav-btn" data-mj-view="toolbox">🎹 Pizarra Musical</button>
        <button type="button" class="nav-btn" data-mj-view="progress">🏆 Logros y Clase</button>
      </div>
      <div class="mj-stats">
        <div class="stat-pill" title="Experiencia acumulada en MusiJuego">
          <span>⭐</span>
          <strong id="mj-global-xp">0</strong>
          <small>XP</small>
        </div>
        <button type="button" class="icon-btn" id="mj-sound-toggle" title="Activar/Silenciar audio">🔊</button>
        <button type="button" class="icon-btn" id="mj-help" title="Guía rápida de MusiJuego">❓</button>
      </div>
    </div>
    <div id="mj-stage"></div>
  `;

  const stageEl = container.querySelector('#mj-stage');

  function refreshXP() {
    const p = loadProgress();
    const el = container.querySelector('#mj-global-xp');
    if (el) el.textContent = p.xp;
  }

  function setNav(v) {
    container.querySelectorAll('[data-mj-view]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mjView === v);
    });
  }

  function go(view, payload = null) {
    if (viewCleanup) {
      viewCleanup();
      viewCleanup = null;
    }
    audio.stopAllScheduled();
    currentView = view;
    setNav(view === 'playing' ? 'library' : view);
    window.dispatchEvent(new CustomEvent('tic-musijuego-nav', { detail: { view: currentView } }));

    if (view === 'library') {
      renderLibrary();
    } else if (view === 'studio') {
      renderStudioView(stageEl, payload || createBlankGame(), {
        onSaved: () => { refreshXP(); window.dispatchEvent(new CustomEvent('tic-musijuego-nav', { detail: { view: currentView } })); },
        onPlayGame: (game) => go('playing', game),
      });
    } else if (view === 'toolbox') {
      viewCleanup = renderToolboxView(stageEl);
    } else if (view === 'progress') {
      renderProgress();
    } else if (view === 'playing') {
      viewCleanup = renderPlayerView(stageEl, payload, {
        onExit: () => go('library'),
        onProgressUpdated: () => { refreshXP(); window.dispatchEvent(new CustomEvent('tic-musijuego-nav', { detail: { view: currentView } })); },
      });
    }
  }
  activeGoFn = go;

  function renderLibrary() {
    const allGames = getAllGames();
    const filtered = allGames.filter(g => {
      if (activeFilter === 'all') return true;
      if (activeFilter === 'custom') return !g.isPreset;
      return g.topic === activeFilter;
    });

    stageEl.innerHTML = `
      <section class="hero-banner">
        <div class="hero-copy">
          <h1 id="juegos-title" tabindex="-1">MusiJuego Studio · Aprende música jugando (8 a 11 años)</h1>
          <p>
            Juegos listos de ritmo, melodía y armonía básica para el aula, o diseña tus propios
            retos personalizados con herramientas interactivas para jugar solo o por equipos.
          </p>
          <div class="hero-actions">
            <button type="button" class="btn btn-white btn-lg" id="mj-hero-create">🛠️ Crear Mi Propio Juego</button>
            <button type="button" class="btn btn-glass btn-lg" id="mj-hero-toolbox">🎹 Abrir Pizarra Musical</button>
          </div>
        </div>
      </section>

      <div class="toolbar-row">
        <div class="filter-chips">
          <button type="button" class="chip ${activeFilter === 'all' ? 'active' : ''}" data-filter="all">Todos (${allGames.length})</button>
          <button type="button" class="chip ${activeFilter === 'ritmo' ? 'active' : ''}" data-filter="ritmo">🥁 Ritmo</button>
          <button type="button" class="chip ${activeFilter === 'melodia' ? 'active' : ''}" data-filter="melodia">🎹 Melodía</button>
          <button type="button" class="chip ${activeFilter === 'armonia' ? 'active' : ''}" data-filter="armonia">🎶 Armonía</button>
          <button type="button" class="chip ${activeFilter === 'mixto' ? 'active' : ''}" data-filter="mixto">🌟 Mixto</button>
          <button type="button" class="chip ${activeFilter === 'custom' ? 'active' : ''}" data-filter="custom">✨ Mis Juegos</button>
        </div>
        <div class="toolbar-actions">
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
            ⬆️ Importar JSON
            <input type="file" id="mj-import-json" accept=".json,application/json" style="display:none;" />
          </label>
        </div>
      </div>

      ${filtered.length === 0 ? `
        <div class="panel" style="text-align:center;padding:36px 20px;">
          <div style="font-size:2.2rem;margin-bottom:8px;">🎼</div>
          <h3 style="margin:0 0 6px;">Aún no hay juegos en esta categoría</h3>
          <p style="color:var(--text-muted);margin:0 0 14px;">Crea un juego desde cero o clona uno existente para adaptarlo a tu clase.</p>
          <button type="button" class="btn btn-primary" id="mj-empty-create">+ Crear Nuevo Juego</button>
        </div>
      ` : `
        <div class="games-grid">
          ${filtered.map(g => {
            const topic = TOPIC_META[g.topic] || TOPIC_META.mixto;
            return `
              <article class="game-card">
                <div>
                  <div class="card-top-badges">
                    <span class="badge ${topic.badgeClass}">${topic.icon} ${topic.label}</span>
                    <div style="display:flex;gap:6px;">
                      ${!g.isPreset ? `<span class="badge badge-custom">Mío</span>` : ''}
                      <span class="badge badge-age">${escapeHtml(g.ageRange || '8-11 años')}</span>
                    </div>
                  </div>
                  <h3 class="game-card-title">${escapeHtml(g.title)}</h3>
                  <p class="game-card-desc">${escapeHtml(g.description)}</p>
                </div>
                <div>
                  <div class="game-card-meta">
                    <span>🎯 ${g.rounds.length} rondas</span>
                    <span>${g.settings?.lives === 0 ? '∞ Práctica' : `❤️ ${g.settings?.lives ?? 5} vidas`}</span>
                  </div>
                  <div class="game-card-actions" style="margin-top:12px;">
                    <button type="button" class="btn btn-primary btn-play-main" data-play-id="${g.id}">▶ Jugar</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${g.id}">
                      ${g.isPreset ? '⧉ Clonar' : '✏️ Editar'}
                    </button>
                    ${!g.isPreset ? `<button type="button" class="btn btn-danger btn-sm" data-del-id="${g.id}" title="Eliminar">🗑️</button>` : ''}
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    `;

    stageEl.querySelector('#mj-hero-create').addEventListener('click', () => go('studio', createBlankGame()));
    stageEl.querySelector('#mj-hero-toolbox').addEventListener('click', () => go('toolbox'));
    const emptyBtn = stageEl.querySelector('#mj-empty-create');
    if (emptyBtn) emptyBtn.addEventListener('click', () => go('studio', createBlankGame()));

    stageEl.querySelectorAll('[data-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        renderLibrary();
      });
    });

    stageEl.querySelectorAll('[data-play-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const g = getGameById(btn.dataset.playId);
        if (g) go('playing', g);
      });
    });

    stageEl.querySelectorAll('[data-edit-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const g = getGameById(btn.dataset.editId);
        if (!g) return;
        const draft = structuredClone(g);
        if (g.isPreset) {
          draft.id = uid('custom');
          draft.title = `${g.title} (Copia del Profe)`;
          draft.isPreset = false;
        }
        go('studio', draft);
      });
    });

    stageEl.querySelectorAll('[data-del-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        deleteCustomGame(btn.dataset.delId);
        showToast('🗑️ Juego eliminado.');
        renderLibrary();
      });
    });

    const imp = stageEl.querySelector('#mj-import-json');
    if (imp) {
      imp.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          if (!parsed.title || !Array.isArray(parsed.rounds) || parsed.rounds.length === 0) {
            throw new Error('Formato inválido');
          }
          parsed.id = uid('custom');
          parsed.isPreset = false;
          upsertCustomGame(parsed);
          refreshXP();
          showToast(`✅ Juego "${parsed.title}" importado.`);
          activeFilter = 'custom';
          renderLibrary();
        } catch {
          showToast('⚠️ Archivo JSON no válido.');
        }
      });
    }
  }

  function renderProgress() {
    const progress = loadProgress();
    const lvl = getLevelInfo(progress.xp);
    const pct = Math.min(100, Math.round((progress.xp / lvl.next) * 100));

    stageEl.innerHTML = `
      <div class="toolbar-row">
        <div>
          <h2 style="font-family:var(--font-display);margin:0;">🏆 Logros y Progreso de la Clase</h2>
          <p style="margin:4px 0 0;color:var(--text-muted);font-size:0.9rem;">
            Seguimiento gamificado de partidas, XP y medallas desbloqueadas.
          </p>
        </div>
        <button type="button" class="btn btn-danger btn-sm" id="mj-reset-prog">Reiniciar Progreso</button>
      </div>

      <div class="panel">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;">
          <div style="display:flex;align-items:center;gap:14px;">
            <div style="width:56px;height:56px;border-radius:16px;background:var(--primary-soft);display:flex;align-items:center;justify-content:center;font-size:1.8rem;">
              ${lvl.icon}
            </div>
            <div>
              <div style="font-size:0.78rem;font-weight:800;color:var(--primary);">NIVEL DE LA CLASE</div>
              <h3 style="font-family:var(--font-display);margin:2px 0;font-size:1.3rem;">${lvl.name}</h3>
              <span style="font-size:0.86rem;color:var(--text-muted);font-weight:700;">${progress.xp} / ${lvl.next} XP</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="hud-pill">🎮 ${progress.gamesPlayed} Partidas</span>
            <span class="hud-pill">🔥 Mejor Racha: ${progress.bestStreak}</span>
            <span class="hud-pill">🏅 ${progress.unlockedBadges.length}/${ACHIEVEMENTS.length} Medallas</span>
          </div>
        </div>
        <div class="progress-track" style="margin-top:14px;height:12px;">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
      </div>

      <div class="panel">
        <h3 class="panel-title" style="margin-bottom:12px;">🏅 Medallas Musicales</h3>
        <div class="badges-grid">
          ${ACHIEVEMENTS.map(b => {
            const unlocked = progress.unlockedBadges.includes(b.id);
            return `
              <div class="achievement-card ${unlocked ? '' : 'locked'}">
                <div class="achievement-icon">${b.icon}</div>
                <div>
                  <div style="font-weight:800;font-size:0.92rem;">${b.title}</div>
                  <div style="font-size:0.78rem;color:var(--text-muted);">${b.description}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    stageEl.querySelector('#mj-reset-prog').addEventListener('click', () => {
      resetProgress();
      refreshXP();
      showToast('Progreso de MusiJuego reiniciado.');
      renderProgress();
    });
  }

  container.querySelectorAll('[data-mj-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.mjView;
      go(v, v === 'studio' ? createBlankGame() : null);
    });
  });

  container.querySelector('#mj-sound-toggle').addEventListener('click', (e) => {
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    e.currentTarget.textContent = nextMuted ? '🔇' : '🔊';
    showToast(nextMuted ? '🔇 Audio silenciado' : '🔊 Audio activado');
  });

  container.querySelector('#mj-help').addEventListener('click', () => {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h2 style="font-family:var(--font-display);margin:0;">🎓 Guía de MusiJuego (8–11 años)</h2>
        <button type="button" class="mini-icon-btn" id="mj-close-help">✕</button>
      </div>
      <ul style="line-height:1.65;padding-left:20px;">
        <li><strong>🎮 Biblioteca:</strong> 4 juegos listos de ritmo, melodía y armonía básica. Juega individual o por equipos en clase.</li>
        <li><strong>🛠️ Crear Mi Juego:</strong> Combina rondas de ritmo (con silencio <em>shshshshs</em> y pulsos de <em>kick</em>), melodía en piano y pentagrama, armonía y trivia con audio.</li>
        <li><strong>🎹 Pizarra Musical:</strong> Piano en vivo, caja de ritmos de 8 pasos y pad de acordes para explicar en clase.</li>
      </ul>
      <button type="button" class="btn btn-primary" id="mj-ok-help" style="width:100%;margin-top:10px;">¡Entendido!</button>
    `);
    document.getElementById('mj-close-help').addEventListener('click', closeModal);
    document.getElementById('mj-ok-help').addEventListener('click', closeModal);
  });

  refreshXP();
  go('library');
}

function unmount() {
  if (viewCleanup) {
    viewCleanup();
    viewCleanup = null;
  }
  activeGoFn = null;
  audio.stopAllScheduled();
  closeModal();
  if (rootEl) {
    rootEl.innerHTML = '';
  }
}

function goView(view) {
  if (activeGoFn) {
    activeGoFn(view, view === 'studio' ? createBlankGame() : null);
  }
}

function getStats() {
  const p = loadProgress();
  return {
    xp: p.xp,
    unlockedCount: p.unlockedBadges.length,
    totalBadges: ACHIEVEMENTS.length,
    gamesPlayed: p.gamesPlayed,
    currentView,
  };
}

window.TIC_MUSIJUEGO = { mount, unmount, go: goView, getStats };
window.dispatchEvent(new Event('tic-musijuego-ready'));
