export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const TOPIC_META = {
  ritmo: { label: 'Ritmo', icon: '🥁', badgeClass: 'badge-ritmo' },
  melodia: { label: 'Melodía', icon: '🎹', badgeClass: 'badge-melodia' },
  armonia: { label: 'Armonía', icon: '🎶', badgeClass: 'badge-armonia' },
  mixto: { label: 'Mixto', icon: '🌟', badgeClass: 'badge-mixto' },
};

export const MECHANIC_META = {
  rhythm_echo: { icon: '🥁', name: 'Ritmo Interactivo', desc: 'Arma patrones, toca al compás o quiz' },
  melody_quest: { icon: '🎹', name: 'Misión Melodía', desc: 'Eco en piano, completa o contorno' },
  harmony_lab: { icon: '🎶', name: 'Laboratorio Armonía', desc: 'Construye tríadas o Mayor vs Menor' },
  music_trivia: { icon: '🎼', name: 'Trivia Audiovisual', desc: 'Pregunta libre con audio opcional' },
};

export function showToast(message, durationMs = 2600) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, durationMs);
}

export function openModal(htmlContent) {
  const backdrop = document.getElementById('modal-backdrop');
  const box = document.getElementById('modal-box');
  if (!backdrop || !box) return;
  box.innerHTML = htmlContent;
  backdrop.classList.remove('hidden');

  const closeHandler = (e) => {
    if (e.target === backdrop) {
      closeModal();
    }
  };
  backdrop.onclick = closeHandler;
}

export function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  if (backdrop) backdrop.classList.add('hidden');
}

export function launchConfetti(durationMs = 2600) {
  const canvas = document.getElementById('confetti-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#635bff', '#ff6b4a', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'];
  const pieces = Array.from({ length: 110 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height * 0.5,
    w: 7 + Math.random() * 7,
    h: 5 + Math.random() * 8,
    color: colors[Math.floor(Math.random() * colors.length)],
    vx: (Math.random() - 0.5) * 4,
    vy: 2.5 + Math.random() * 4.5,
    rot: Math.random() * 360,
    vrot: (Math.random() - 0.5) * 10,
  }));

  const start = performance.now();
  function frame(now) {
    const elapsed = now - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }

    if (elapsed < durationMs) {
      requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(frame);
}
