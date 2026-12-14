import { AudioSettings, PlayerProgress } from '../types/game';

const PROGRESS_KEY = 'food_rush_progress_v2';
const SETTINGS_KEY = 'food_rush_settings_v2';

export const DEFAULT_PROGRESS: PlayerProgress = {
  coins: 80,
  wins: 0,
  racesCompleted: 0,
  unlockedCharacters: ['taco'],
  selectedCharacter: 'taco',
  player2Character: 'burger',
  selectedTrack: 'candy-kingdom',
  useRandomTrack: false,
  recentTracks: [],
  difficulty: 'medium',
  soloAiCount: 5,
  localAiCount: 2,
  teamSize: 3,
  selectedTeam: 'red',
  completedTracks: [],
  bestTimesMs: {},
};

export const DEFAULT_SETTINGS: AudioSettings = {
  musicVolume: 0.45,
  sfxVolume: 0.72,
  muted: false,
  touchControlsMode: 'auto',
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      unlockedCharacters:
        Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
          ? parsed.unlockedCharacters
          : ['taco'],
      completedTracks: Array.isArray(parsed.completedTracks) ? parsed.completedTracks : [],
      recentTracks: Array.isArray(parsed.recentTracks) ? parsed.recentTracks : [],
      bestTimesMs:
        parsed.bestTimesMs && typeof parsed.bestTimesMs === 'object' ? parsed.bestTimesMs : {},
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProgressStorage(): PlayerProgress {
  const fresh = { ...DEFAULT_PROGRESS };
  saveProgress(fresh);
  return fresh;
}

export function loadSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AudioSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
