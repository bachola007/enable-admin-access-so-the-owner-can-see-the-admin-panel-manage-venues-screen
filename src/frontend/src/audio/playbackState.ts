/**
 * playbackState.ts — Persist playback intent across page reloads.
 *
 * Saves { wasPlaying, volume, timestamp } to localStorage so the app can
 * offer a "Resume?" prompt when the user returns after a recent session.
 *
 * We intentionally DO NOT auto-resume — browser autoplay policy requires a
 * fresh user gesture. We only set a flag so the UI can show a resume banner.
 */

const STORAGE_KEY = "mwr_playback_state";
const RESUME_WINDOW_MS = 30 * 60 * 1000; // 30 minutes

export interface PersistedPlaybackState {
  wasPlaying: boolean;
  volume: number;
  timestamp: number;
}

const DEFAULT_STATE: PersistedPlaybackState = {
  wasPlaying: false,
  volume: 1,
  timestamp: 0,
};

// --------------------------------------------------------------------------
// Read / Write
// --------------------------------------------------------------------------

export function loadPlaybackState(): PersistedPlaybackState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedPlaybackState>;
    return {
      wasPlaying: Boolean(parsed.wasPlaying),
      volume: typeof parsed.volume === "number" ? parsed.volume : 1,
      timestamp: typeof parsed.timestamp === "number" ? parsed.timestamp : 0,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function savePlaybackState(wasPlaying: boolean, volume = 1): void {
  try {
    const state: PersistedPlaybackState = {
      wasPlaying,
      volume,
      timestamp: Date.now(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage unavailable (e.g., private mode quota exceeded) — ignore
  }
}

export function clearPlaybackState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

// --------------------------------------------------------------------------
// Helpers
// --------------------------------------------------------------------------

/**
 * Returns true if the persisted state indicates the user was playing recently
 * AND the timestamp is within the resume window. This is used to show a
 * "Resume playback?" prompt instead of silently auto-starting (which would
 * be blocked by browser autoplay policy anyway).
 */
export function shouldOfferResume(): boolean {
  const state = loadPlaybackState();
  if (!state.wasPlaying) return false;
  const age = Date.now() - state.timestamp;
  return age < RESUME_WINDOW_MS;
}
