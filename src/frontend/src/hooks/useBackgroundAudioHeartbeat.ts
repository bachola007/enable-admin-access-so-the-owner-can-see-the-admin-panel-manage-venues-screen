import { useCallback, useEffect, useRef } from "react";
import * as audioManager from "../audio/audioManager";

interface UseBackgroundAudioHeartbeatProps {
  userWantsToPlay: boolean;
  streamUrl?: string; // kept for API compatibility — audioManager owns the URL
}

const POLL_INTERVAL_MS = 3000; // tighter 3 s polling
const STALL_THRESHOLD = 2; // 2 consecutive stalled polls = 6 s before reconnect

/**
 * Polls every 3 s to detect if the audio has silently stalled while
 * userWantsToPlay is true. Uses exponential back-off (capped at 30 s) between
 * reconnect attempts. Immediately checks on visibilitychange (page becomes
 * visible after backgrounding).
 */
export function useBackgroundAudioHeartbeat({
  userWantsToPlay,
  streamUrl: _streamUrl,
}: UseBackgroundAudioHeartbeatProps) {
  const stallCountRef = useRef(0);
  const retryDelayRef = useRef(1000);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userWantsToPlayRef = useRef(userWantsToPlay);

  useEffect(() => {
    userWantsToPlayRef.current = userWantsToPlay;
  }, [userWantsToPlay]);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const tryReconnect = useCallback(() => {
    if (!userWantsToPlayRef.current) return;

    console.log("[Heartbeat] Reconnecting stream after stall");
    retryDelayRef.current = Math.min(retryDelayRef.current * 2, 30000);

    audioManager
      .reconnect()
      .then(() => {
        console.log("[Heartbeat] Reconnect succeeded");
        stallCountRef.current = 0;
        retryDelayRef.current = 1000;
      })
      .catch((err: Error) => {
        console.warn("[Heartbeat] Reconnect failed:", err.message);
        if (userWantsToPlayRef.current) {
          clearRetryTimer();
          retryTimerRef.current = setTimeout(
            tryReconnect,
            retryDelayRef.current,
          );
        }
      });
  }, [clearRetryTimer]);

  const checkAndRecover = useCallback(() => {
    if (!userWantsToPlayRef.current) return;

    const audio = audioManager.getElement();
    const stalled = audio.paused && !audio.ended;

    if (stalled) {
      stallCountRef.current += 1;
      console.log(
        `[Heartbeat] Stall detected (${stallCountRef.current}/${STALL_THRESHOLD})`,
      );

      if (stallCountRef.current >= STALL_THRESHOLD) {
        stallCountRef.current = 0;
        clearRetryTimer();
        tryReconnect();
      } else {
        // Soft resume attempt first (no src reload)
        audio.play().catch(() => {
          /* soft attempt failed — next poll will hit reconnect */
        });
      }
    } else if (!audio.paused) {
      // Playing normally — reset counters
      stallCountRef.current = 0;
      retryDelayRef.current = 1000;
    }
  }, [clearRetryTimer, tryReconnect]);

  // Heartbeat interval
  useEffect(() => {
    if (!userWantsToPlay) {
      clearRetryTimer();
      stallCountRef.current = 0;
      return;
    }

    const interval = setInterval(() => {
      if (!userWantsToPlayRef.current) return;
      checkAndRecover();
    }, POLL_INTERVAL_MS);

    return () => {
      clearInterval(interval);
      clearRetryTimer();
    };
  }, [userWantsToPlay, checkAndRecover, clearRetryTimer]);

  // Immediate recovery when the page becomes visible again
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && userWantsToPlayRef.current) {
        const audio = audioManager.getElement();
        if (audio.paused) {
          console.log("[Heartbeat] Page visible and stalled — immediate check");
          stallCountRef.current = STALL_THRESHOLD; // force reconnect path
          checkAndRecover();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [checkAndRecover]);
}
