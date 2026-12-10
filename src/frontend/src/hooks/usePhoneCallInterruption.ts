/**
 * usePhoneCallInterruption.ts
 *
 * Detects external audio interruptions (incoming phone calls, system audio
 * focus loss) and automatically resumes streaming once the interruption ends.
 *
 * Strategy
 * ────────
 * iOS Safari:  The browser fires a "pause" event on the audio element when a
 *              phone call starts. When the call ends, iOS returns focus and the
 *              page becomes visible again (or a "play" event arrives). We use
 *              the Page Visibility API and a follow-up "play"/"playing" event
 *              to detect recovery.
 *
 * Android Chrome: The browser fires "pause" and then, if available,
 *              navigator.mediaSession's "pause" action fires with reason
 *              "audiofocusloss". When focus returns, "play" is fired or
 *              visibility becomes visible. We also listen for the non-standard
 *              "audiofocuschange" event on navigator.mediaSession where
 *              Chrome exposes it.
 *
 * Coordination with useStreamInterruptionRecovery
 * ─────────────────────────────────────────────────
 * The recovery hook's pause handler would normally try to resume after 500 ms.
 * To prevent both hooks from fighting over the same resume, this module exports
 * `isExternalInterruption()` which the recovery hook checks before acting.
 */

import { useCallback, useEffect, useRef } from "react";
import * as audioManager from "../audio/audioManager";

// ---------------------------------------------------------------------------
// Shared interruption state — module-level so useStreamInterruptionRecovery
// can read it without prop drilling.
// ---------------------------------------------------------------------------
let _externalInterruptionActive = false;

/** True while a phone-call / audio-focus-loss interruption is in progress. */
export function isExternalInterruption(): boolean {
  return _externalInterruptionActive;
}

// ---------------------------------------------------------------------------
// Minimum gap between an external interruption starting and us attempting
// a resume. This prevents a spurious quick-resume on iOS where the "pause"
// event sometimes fires briefly during stream reconnects.
// ---------------------------------------------------------------------------
const INTERRUPTION_GRACE_MS = 1500;

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

interface UsePhoneCallInterruptionProps {
  /** Mirror of AppContent.userWantsToPlay — true means the user tapped Play */
  userWantsToPlay: boolean;
}

export function usePhoneCallInterruption({
  userWantsToPlay,
}: UsePhoneCallInterruptionProps) {
  const userWantsToPlayRef = useRef(userWantsToPlay);
  const interruptionStartRef = useRef<number | null>(null);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    userWantsToPlayRef.current = userWantsToPlay;
  }, [userWantsToPlay]);

  // -------------------------------------------------------------------------
  // Attempt to resume after an interruption ends.
  // Debounced so rapid visibility flickers don't cause multiple resume calls.
  // -------------------------------------------------------------------------
  const scheduleResume = useCallback(() => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = setTimeout(() => {
      resumeTimerRef.current = null;
      if (!userWantsToPlayRef.current) {
        _externalInterruptionActive = false;
        return;
      }
      const audio = audioManager.getElement();
      if (audio.paused) {
        console.log(
          "[PhoneCallInterruption] Interruption ended — reconnecting stream to clear stale buffer",
        );
        // Use reconnect() (not play()) so the stream source is reloaded.
        // Calling plain play() after a phone call resumes the corrupted
        // in-memory buffer, causing audible distortion. reconnect() sets
        // a fresh src, calls load(), then play() for a clean connection.
        audioManager.reconnect().catch((err: Error) => {
          console.warn(
            "[PhoneCallInterruption] Reconnect after interruption failed:",
            err.message,
          );
          // heartbeat will pick up from here
        });
      }
      _externalInterruptionActive = false;
    }, 800);
  }, []);

  // -------------------------------------------------------------------------
  // Core event listeners — registered once against the stable singleton
  // -------------------------------------------------------------------------
  useEffect(() => {
    const audio = audioManager.getElement();

    // ── "pause" on the audio element ──────────────────────────────────────
    // An external interruption arrives as an unexpected pause:
    //   • userWantsToPlay is true  →  the user did NOT ask to pause
    //   • We record the interruption time and mark the flag
    const handleAudioPause = () => {
      if (!userWantsToPlayRef.current) {
        // User intentionally paused — not an interruption
        return;
      }
      // Mark external interruption
      _externalInterruptionActive = true;
      interruptionStartRef.current = Date.now();
      console.log("[PhoneCallInterruption] External pause detected");
    };

    // ── "playing" / "play" on the audio element ────────────────────────────
    // If the audio recovers on its own (e.g. Bluetooth reconnect) clear state.
    const handleAudioPlaying = () => {
      if (_externalInterruptionActive) {
        console.log(
          "[PhoneCallInterruption] Audio resumed on its own — clearing interruption flag",
        );
      }
      _externalInterruptionActive = false;
      interruptionStartRef.current = null;
      if (resumeTimerRef.current) {
        clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = null;
      }
    };

    // ── Page Visibility ────────────────────────────────────────────────────
    // On iOS, the page hides during a call and becomes visible again when done.
    // On Android, the page may stay visible but audio focus is lost/regained.
    const handleVisibilityChange = () => {
      if (document.hidden) return;
      // Page became visible — check if we were interrupted
      if (
        _externalInterruptionActive &&
        userWantsToPlayRef.current &&
        interruptionStartRef.current !== null &&
        Date.now() - interruptionStartRef.current >= INTERRUPTION_GRACE_MS
      ) {
        console.log(
          "[PhoneCallInterruption] Page visible after interruption — scheduling resume",
        );
        scheduleResume();
      }
    };

    // ── MediaSession audiofocuschange (non-standard, Chrome Android) ───────
    // Chrome fires this on the mediaSession object when audio focus changes.
    // 'audiofocusloss' → we lost focus (call started)
    // 'audiofocus'     → we regained focus (call ended)
    interface MediaSessionWithAudioFocus extends MediaSession {
      addEventListener: (
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions,
      ) => void;
      removeEventListener: (
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | EventListenerOptions,
      ) => void;
    }
    let mediaSessionSupported = false;
    const handleAudioFocusChange = (event: Event) => {
      const focusEvent = event as Event & { type: string };
      if (focusEvent.type === "audiofocuschange") {
        // Chrome doesn't expose the new focus state on the event directly;
        // infer it from whether the audio is paused.
        const audio = audioManager.getElement();
        if (audio.paused && userWantsToPlayRef.current) {
          _externalInterruptionActive = true;
          interruptionStartRef.current = Date.now();
          console.log(
            "[PhoneCallInterruption] audiofocuschange — focus lost (paused)",
          );
        } else if (!audio.paused) {
          _externalInterruptionActive = false;
          console.log(
            "[PhoneCallInterruption] audiofocuschange — focus regained",
          );
        }
      }
    };

    if ("mediaSession" in navigator) {
      try {
        const ms = navigator.mediaSession as MediaSessionWithAudioFocus;
        ms.addEventListener("audiofocuschange", handleAudioFocusChange);
        mediaSessionSupported = true;
      } catch {
        // Browser does not support this non-standard event — safe to ignore
      }
    }

    // ── "resume" on document (legacy) ──────────────────────────────────────
    // Some Android builds fire a "resume" event on document after a call.
    const handleDocumentResume = () => {
      if (_externalInterruptionActive && userWantsToPlayRef.current) {
        console.log(
          "[PhoneCallInterruption] document resume event — scheduling resume",
        );
        scheduleResume();
      }
    };

    audio.addEventListener("pause", handleAudioPause);
    audio.addEventListener("playing", handleAudioPlaying);
    audio.addEventListener("play", handleAudioPlaying);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("resume", handleDocumentResume);

    return () => {
      audio.removeEventListener("pause", handleAudioPause);
      audio.removeEventListener("playing", handleAudioPlaying);
      audio.removeEventListener("play", handleAudioPlaying);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("resume", handleDocumentResume);
      if (mediaSessionSupported) {
        try {
          const ms = navigator.mediaSession as MediaSessionWithAudioFocus;
          ms.removeEventListener("audiofocuschange", handleAudioFocusChange);
        } catch {
          // ignore
        }
      }
      if (resumeTimerRef.current) {
        clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = null;
      }
      _externalInterruptionActive = false;
    };
  }, [scheduleResume]);

  // -------------------------------------------------------------------------
  // If userWantsToPlay turns false (user paused), clear any pending resume
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!userWantsToPlay) {
      _externalInterruptionActive = false;
      if (resumeTimerRef.current) {
        clearTimeout(resumeTimerRef.current);
        resumeTimerRef.current = null;
      }
    }
  }, [userWantsToPlay]);
}
