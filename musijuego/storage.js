import { PRESET_GAMES } from './presets.js';

const KEYS = {
  CUSTOM_GAMES: 'musijuego_custom_games_v1',
  PROGRESS: 'musijuego_progress_v1',
};

const DEFAULT_PROGRESS = {
  xp: 0,
  gamesPlayed: 0,
  bestStreak: 0,
  unlockedBadges: [],
  recentSessions: [], // { gameTitle, mode, score, accuracy, date }
};

export function loadCustomGames() {
  try {
    const raw = localStorage.getItem(KEYS.CUSTOM_GAMES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomGames(games) {
  localStorage.setItem(KEYS.CUSTOM_GAMES, JSON.stringify(games));
}

export function getAllGames() {
  const custom = loadCustomGames();
  return [...custom, ...PRESET_GAMES];
}

export function getGameById(id) {
  return getAllGames().find(g => g.id === id) || null;
}

export function upsertCustomGame(game) {
  const custom = loadCustomGames();
  const idx = custom.findIndex(g => g.id === game.id);
  const toSave = { ...game, isPreset: false, updatedAt: new Date().toISOString() };
  if (idx >= 0) {
    custom[idx] = toSave;
  } else {
    custom.unshift(toSave);
  }
  saveCustomGames(custom);
  unlockBadge('teacher_creator');
  return toSave;
}

export function deleteCustomGame(id) {
  const custom = loadCustomGames().filter(g => g.id !== id);
  saveCustomGames(custom);
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(KEYS.PROGRESS);
    if (!raw) return { ...DEFAULT_PROGRESS };
    return { ...DEFAULT_PROGRESS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress) {
  localStorage.setItem(KEYS.PROGRESS, JSON.stringify(progress));
}

export function unlockBadge(badgeId) {
  const progress = loadProgress();
  if (!progress.unlockedBadges.includes(badgeId)) {
    progress.unlockedBadges.push(badgeId);
    saveProgress(progress);
    return true;
  }
  return false;
}

export function recordGameSession({ game, score, accuracy, maxStreak, isTeamMode, winnerLabel }) {
  const progress = loadProgress();
  progress.xp += Math.max(20, Math.round(score / 4));
  progress.gamesPlayed += 1;
  if (maxStreak > progress.bestStreak) {
    progress.bestStreak = maxStreak;
  }

  progress.recentSessions.unshift({
    gameTitle: game.title,
    topic: game.topic,
    mode: isTeamMode ? 'Equipos' : 'Individual',
    winnerLabel: winnerLabel || 'Estudiante',
    score,
    accuracy,
    date: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
  });
  progress.recentSessions = progress.recentSessions.slice(0, 15);

  const newlyUnlocked = [];
  const tryUnlock = (id) => {
    if (!progress.unlockedBadges.includes(id)) {
      progress.unlockedBadges.push(id);
      newlyUnlocked.push(id);
    }
  };

  tryUnlock('first_game');
  if (maxStreak >= 3) tryUnlock('streak_3');
  if (isTeamMode) tryUnlock('team_champion');
  if (game.topic === 'ritmo' && accuracy >= 80) tryUnlock('rhythm_master');
  if (game.topic === 'melodia' && accuracy >= 50) tryUnlock('melody_ear');
  if (game.topic === 'armonia') tryUnlock('harmony_wizard');

  saveProgress(progress);
  return { progress, newlyUnlocked };
}

export function resetProgress() {
  saveProgress({ ...DEFAULT_PROGRESS });
}
