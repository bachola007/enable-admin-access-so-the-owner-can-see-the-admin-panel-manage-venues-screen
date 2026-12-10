import { useEffect, useRef } from "react";
import * as audioManager from "../audio/audioManager";
import { isExternalInterruption } from "./usePhoneCallInterruption";

interface UseStreamInterruptionRecoveryProps {
  /** Legacy prop kept for API compatibility — audioManager is used directly */
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  userWantsToPlay: boolean;
  streamUrl?: string;
  onRecoveryStateChange: (state: string) => void;
  onRecoveryError: (message: string) => void;
}

const MAX_RETRY_ATTEMPTS = 8;
const INITIAL_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 30000;
const STALL_TIMEOUT_MS = 10000;
const WAITING_TIMEOUT_MS = 10000;

function getBackoff(attempt: number): number {
  return Math.min(INITIAL_RETRY_DELAY_MS * 2 ** attempt, MAX_RETRY_DELAY_MS);
}

/**
 * Handles audio element events to detect and recover from stream interruptions.
 *
 * Events handled:
 *  - ended    → reconnect immediately (live streams don't end normally)
 *  - stalled  → wait STALL_TIMEOUT_MS, then force reconnect
 *  - error    → reconnect with exponential backoff
 *  - waiting  → wait WAITING_TIMEOUT_MS, then force reconnect
 *  - playing  → clear all timers, reset retry counter
 *  - pause    → if user wants to play, attempt resume after 500 ms
 *  - suspend  → if user wants to play, attempt resume
 */
export function useStreamInterruptionRecovery({
  userWantsToPlay,
  onRecoveryStateChange,
  onRecoveryError,
}: UseStreamInterruptionRecoveryProps) {
  const retryCountRef = useRef(0);
  const isRecoveringRef = useRef(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waitingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userWantsToPlayRef = useRef(userWantsToPlay);
  const onRecoveryStateChangeRef = useRef(onRecoveryStateChange);
  const onRecoveryErrorRef = useRef(onRecoveryError);

  useEffect(() => {
    userWantsToPlayRef.current = userWantsToPlay;
  }, [userWantsToPlay]);

  useEffect(() => {
    onRecoveryStateChangeRef.current = onRecoveryStateChange;
  }, [onRecoveryStateChange]);

  useEffect(() => {
    onRecoveryErrorRef.current = onRecoveryError;
  }, [onRecoveryError]);

  useEffect(() => {
    const audio = audioManager.getElement();

    const clearTimers = () => {
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (stallTimerRef.current) {
        clearTimeout(stallTimerRef.current);
        stallTimerRef.current = null;
      }
      if (waitingTimerRef.current) {
        clearTimeout(waitingTimerRef.current);
        waitingTimerRef.current = null;
      }
    };

    const attemptRecovery = (attempt: number) => {
      if (!userWantsToPlayRef.current) return;
      if (isRecoveringRef.current) return;

      if (attempt >= MAX_RETRY_ATTEMPTS) {
        console.error("[Recovery] Max retries reached");
        onRecoveryStateChangeRef.current("error");
        onRecoveryErrorRef.current(
          "Unable to connect. Please check your connection and try again.",
        );
        isRecoveringRef.current = false;
        return;
      }

      const delay = attempt === 0 ? 0 : getBackoff(attempt - 1);
      isRecoveringRef.current = true;
      onRecoveryStateChangeRef.current("reconnecting");

      console.log(
        `[Recovery] Attempt ${attempt + 1}/${MAX_RETRY_ATTEMPTS} in ${delay}ms`,
      );

      retryTimerRef.current = setTimeout(() => {
        if (!userWantsToPlayRef.current) {
          isRecoveringRef.current = false;
          return;
        }

        audioManager
          .reconnect()
          .then(() => {
            console.log("[Recovery] Reconnect succeeded");
            retryCountRef.current = 0;
            isRecoveringRef.current = false;
          })
          .catch((err: Error) => {
            console.warn("[Recovery] Reconnect failed:", err.message);
            isRecoveringRef.current = false;
            if (userWantsToPlayRef.current) {
              attemptRecovery(attempt + 1);
            }
          });
      }, delay);

      retryCountRef.current = attempt + 1;
    };

    // -----------------------------------------------------------------------
    // ended — live streams should never end; reconnect immediately
    // -----------------------------------------------------------------------
    const handleEnded = () => {
      console.log("[Recovery] Stream ended");
      if (userWantsToPlayRef.current) {
        clearTimers();
        attemptRecovery(0);
      }
    };

    // -----------------------------------------------------------------------
    // stalled — network stall detected
    // -----------------------------------------------------------------------
    const handleStalled = () => {
      console.log("[Recovery] Stream stalled");
      if (userWantsToPlayRef.current && !stallTimerRef.current) {
        stallTimerRef.current = setTimeout(() => {
          stallTimerRef.current = null;
          if (userWantsToPlayRef.current && audio.paused) {
            console.log("[Recovery] Stall timeout — reconnecting");
            attemptRecovery(0);
          }
        }, STALL_TIMEOUT_MS);
      }
    };

    // -----------------------------------------------------------------------
    // error — network or media error
    // -----------------------------------------------------------------------
    const handleError = () => {
      const code = audio.error?.code ?? -1;
      console.warn("[Recovery] Stream error, code:", code);
      if (userWantsToPlayRef.current) {
        clearTimers();
        attemptRecovery(retryCountRef.current);
      }
    };

    // -----------------------------------------------------------------------
    // waiting — browser buffering (normal, but not for >10s)
    // -----------------------------------------------------------------------
    const handleWaiting = () => {
      onRecoveryStateChangeRef.current("buffering");
      if (userWantsToPlayRef.current && !waitingTimerRef.current) {
        waitingTimerRef.current = setTimeout(() => {
          waitingTimerRef.current = null;
          const stillWaiting = !audio.paused && audio.readyState < 3;
          const paused = audio.paused;
          if (userWantsToPlayRef.current && (stillWaiting || paused)) {
            console.log("[Recovery] Waiting timeout — reconnecting");
            attemptRecovery(0);
          }
        }, WAITING_TIMEOUT_MS);
      }
    };

    // -----------------------------------------------------------------------
    // playing — clear all timers, reset counters
    // -----------------------------------------------------------------------
    const handlePlaying = () => {
      clearTimers();
      retryCountRef.current = 0;
      isRecoveringRef.current = false;
      onRecoveryStateChangeRef.current("playing");
    };

    // -----------------------------------------------------------------------
    // pause — unexpected pause (interruption) → attempt resume after 500 ms
    //
    // NOTE: If usePhoneCallInterruption has flagged an external interruption
    // (e.g. incoming phone call), that hook owns the resume path. We skip the
    // 500ms retry here to avoid fighting it.
    // -----------------------------------------------------------------------
    let pauseResumeTimer: ReturnType<typeof setTimeout> | null = null;
    const handlePause = () => {
      if (!userWantsToPlayRef.current) {
        clearTimers();
        retryCountRef.current = 0;
        isRecoveringRef.current = false;
        return;
      }
      if (document.hidden) return;

      // Defer to usePhoneCallInterruption when a system-level interruption
      // (phone call, audio focus loss) is responsible for the pause.
      if (isExternalInterruption()) {
        console.log(
          "[Recovery] Pause from external interruption — deferring to PhoneCallInterruption hook",
        );
        return;
      }

      if (pauseResumeTimer) clearTimeout(pauseResumeTimer);
      pauseResumeTimer = setTimeout(() => {
        pauseResumeTimer = null;
        // Re-check: if an interruption started during the 500ms window, back off
        if (isExternalInterruption()) return;
        if (audio.paused && userWantsToPlayRef.current) {
          audio.play().catch((err: Error) => {
            console.warn("[Recovery] Pause-resume failed:", err.message);
          });
        }
      }, 500);
    };

    // -----------------------------------------------------------------------
    // suspend — browser suspended loading
    // -----------------------------------------------------------------------
    const handleSuspend = () => {
      if (!userWantsToPlayRef.current) return;
      if (audio.paused) {
        audio.play().catch(() => {
          /* heartbeat will pick up */
        });
      }
    };

    // -----------------------------------------------------------------------
    // progress — data arriving; clear stall timer
    // -----------------------------------------------------------------------
    const handleProgress = () => {
      if (stallTimerRef.current) {
        clearTimeout(stallTimerRef.current);
        stallTimerRef.current = null;
      }
    };

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("stalled", handleStalled);
    audio.addEventListener("error", handleError);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("playing", handlePlaying);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("suspend", handleSuspend);
    audio.addEventListener("progress", handleProgress);

    return () => {
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("stalled", handleStalled);
      audio.removeEventListener("error", handleError);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("playing", handlePlaying);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("suspend", handleSuspend);
      audio.removeEventListener("progress", handleProgress);
      clearTimers();
      if (pauseResumeTimer) clearTimeout(pauseResumeTimer);
    };
  }, []); // register once — all state accessed via stable refs

  // Reset when user intent turns off
  useEffect(() => {
    if (!userWantsToPlay) {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      if (stallTimerRef.current) clearTimeout(stallTimerRef.current);
      if (waitingTimerRef.current) clearTimeout(waitingTimerRef.current);
      retryTimerRef.current = null;
      stallTimerRef.current = null;
      waitingTimerRef.current = null;
      retryCountRef.current = 0;
      isRecoveringRef.current = false;
    }
  }, [userWantsToPlay]);
}
