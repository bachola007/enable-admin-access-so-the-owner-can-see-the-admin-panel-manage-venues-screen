/**
 * audioManager.ts — Single global HTMLAudioElement singleton.
 *
 * The element is created ONCE at module load time, appended to document.body,
 * and never destroyed. This is the only place an HTMLAudioElement is created
 * for the stream. React components must NEVER create their own Audio instances.
 *
 * Why module-level singleton?
 *  - iOS Safari grants background-audio privileges only to elements that were
 *    part of the DOM when the user tapped Play. Re-creating the element after
 *    backgrounding or reload resets that privilege.
 *  - Android Chrome: a single long-lived element keeps the media focus session
 *    alive across app-switch and screen-lock cycles.
 */

export const STREAM_URL =
  "https://www.mawalkingradio.app/listen/mawalking_radio/mawalkingRhumba";

// --------------------------------------------------------------------------
// Create the singleton element exactly once
// --------------------------------------------------------------------------
let _audio: HTMLAudioElement | null = null;

function createAudioElement(): HTMLAudioElement {
  const el = document.createElement("audio");

  // Required for iOS background / AirPlay classification
  el.preload = "none";
  el.setAttribute("playsinline", "");
  el.setAttribute("x-webkit-airplay", "allow");
  el.setAttribute("webkit-playsinline", "");
  // Needed for CORS-enabled artwork/metadata from AzuraCast
  el.crossOrigin = "anonymous";
  // Keep out of the visual layout
  el.style.display = "none";
  el.style.position = "absolute";
  el.style.width = "0";
  el.style.height = "0";

  // Set source — do NOT call load() yet; playback starts only after user tap
  el.src = STREAM_URL;

  // Attach directly to body so it survives React tree re-renders / unmounts
  // Guard: only append if document.body exists (it may be null if called before DOMContentLoaded)
  if (document.body) {
    document.body.appendChild(el);
  } else {
    // Fallback: append once body is available
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        document.body.appendChild(el);
      },
      { once: true },
    );
  }

  return el;
}

function getOrCreateAudio(): HTMLAudioElement {
  if (!_audio) {
    _audio = createAudioElement();
  }
  return _audio;
}

// NOTE: Do NOT call getOrCreateAudio() at module evaluation time.
// The audio element is created lazily on first use (inside a React useEffect
// after the component tree has mounted). Calling document.body.appendChild()
// at module load time can crash React startup if document.body is null.

// --------------------------------------------------------------------------
// State tracking
// --------------------------------------------------------------------------

/** Set to true the first time play() is called inside a user-gesture handler */
let hasUserInteracted = false;

// --------------------------------------------------------------------------
// Public API
// --------------------------------------------------------------------------

export function getElement(): HTMLAudioElement {
  return getOrCreateAudio();
}

export function isPlaying(): boolean {
  const audio = getOrCreateAudio();
  return !audio.paused && !audio.ended && audio.readyState > 0;
}

/**
 * Begin playback.
 * Must be called from inside a user-gesture handler on first call.
 * Returns the play() Promise so callers can handle autoplay-policy rejections.
 */
export function play(): Promise<void> {
  const audio = getOrCreateAudio();

  // Ensure src is always set before playing (safe to set multiple times)
  if (!audio.src || audio.src === window.location.href) {
    audio.src = STREAM_URL;
  }

  hasUserInteracted = true;

  return audio.play();
}

/**
 * Pause playback (user-initiated).
 */
export function pause(): void {
  const audio = getOrCreateAudio();
  audio.pause();
}

/**
 * Force reconnect: clear src, reload, then play.
 * Used by recovery hooks when a stall or interruption is detected.
 */
export function reconnect(): Promise<void> {
  const audio = getOrCreateAudio();
  audio.src = "";
  audio.src = STREAM_URL;
  audio.load();
  return audio.play();
}

/**
 * Set volume in [0, 1] range.
 */
export function setVolume(vol: number): void {
  const audio = getOrCreateAudio();
  audio.volume = Math.max(0, Math.min(1, vol));
}

export function getVolume(): number {
  return getOrCreateAudio().volume;
}

/**
 * Whether the user has ever triggered a play() call.
 * Used to guard auto-resume logic — we must not autoplay before the first
 * user interaction (browser autoplay policy).
 */
export function hadUserInteraction(): boolean {
  return hasUserInteracted;
}
