import { useEffect, useRef } from "react";
import * as audioManager from "../audio/audioManager";
import { savePlaybackState } from "../audio/playbackState";

interface UseAppLifecyclePlaybackRecoveryProps {
  /** Legacy prop kept for API compatibility — ignored, audioManager is used directly */
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  userWantsToPlay: boolean;
  isPlaying: boolean;
  onResumeNeeded: () => void;
}

/**
 * Handles app visibility / focus changes and attempts to resume audio playback
 * when the app returns to the foreground after being backgrounded, the screen
 * was locked, or another app was brought forward.
 *
 * Covers:
 *  - visibilitychange (tab/app switching, screen lock on Android)
 *  - window focus (desktop browser tab switch)
 *  - pageshow with persisted=true (iOS bfcache restore)
 *  - iOS audio interruption detection (phone call / Siri / alarm)
 *  - Android stream-ended on interruption
 */
export function useAppLifecyclePlaybackRecovery({
  userWantsToPlay,
  isPlaying,
  onResumeNeeded,
}: UseAppLifecyclePlaybackRecoveryProps) {
  const wasPlayingBeforeHiddenRef = useRef(false);
  const resumeAttemptedRef = useRef(false);
  const userWantsToPlayRef = useRef(userWantsToPlay);
  const isPlayingRef = useRef(isPlaying);

  useEffect(() => {
    userWantsToPlayRef.current = userWantsToPlay;
  }, [userWantsToPlay]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    // Keep persisted state in sync
    savePlaybackState(isPlaying, audioManager.getElement().volume);
  }, [isPlaying]);

  useEffect(() => {
    // -----------------------------------------------------------------------
    // visibilitychange — primary mechanism for screen-lock / app-switch
    // -----------------------------------------------------------------------
    const handleVisibilityChange = () => {
      const audio = audioManager.getElement();

      if (document.hidden) {
        wasPlayingBeforeHiddenRef.current =
          isPlayingRef.current && userWantsToPlayRef.current;
        resumeAttemptedRef.current = false;
        console.log(
          "[Lifecycle] Page hidden, wasPlaying:",
          wasPlayingBeforeHiddenRef.current,
        );
      } else {
        resumeAttemptedRef.current = false;
        console.log(
          "[Lifecycle] Page visible, userWantsToPlay:",
          userWantsToPlayRef.current,
          "audio.paused:",
          audio.paused,
        );

        if (userWantsToPlayRef.current && audio.paused) {
          resumeAttemptedRef.current = true;
          console.log("[Lifecycle] Attempting resume on visibility restore");

          audio.play().catch((err: Error) => {
            console.warn("[Lifecycle] Auto-resume failed:", err.message);
            onResumeNeeded();
          });
        }
      }
    };

    // -----------------------------------------------------------------------
    // pageshow — handles iOS bfcache restore (page kept in memory)
    // -----------------------------------------------------------------------
    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;

      console.log(
        "[Lifecycle] bfcache restore, userWantsToPlay:",
        userWantsToPlayRef.current,
      );
      const audio = audioManager.getElement();

      if (userWantsToPlayRef.current && audio.paused) {
        // On bfcache restore, reload src first to force a fresh connection
        audio.src = audioManager.STREAM_URL;
        audio.load();
        audio.play().catch((err: Error) => {
          console.warn("[Lifecycle] bfcache resume failed:", err.message);
          onResumeNeeded();
        });
      }
    };

    // -----------------------------------------------------------------------
    // focus — desktop browser: user switches back to the tab
    // -----------------------------------------------------------------------
    const handleFocus = () => {
      const audio = audioManager.getElement();
      if (resumeAttemptedRef.current) return;
      if (userWantsToPlayRef.current && audio.paused) {
        console.log("[Lifecycle] Window focused, attempting resume");
        resumeAttemptedRef.current = true;
        audio.play().catch((err: Error) => {
          console.warn("[Lifecycle] Focus resume failed:", err.message);
          onResumeNeeded();
        });
      }
    };

    // -----------------------------------------------------------------------
    // iOS audio interruption detection
    // A phone call / Siri / alarm fires a 'pause' event on the audio element.
    // We detect this as: audio paused AND userWantsToPlay AND page is visible.
    // After a 1 s delay (interruption usually short) we attempt to resume.
    // -----------------------------------------------------------------------
    let iosInterruptionTimerRef: ReturnType<typeof setTimeout> | null = null;

    const handleAudioPause = () => {
      if (!userWantsToPlayRef.current) return;
      if (document.hidden) return; // handled by visibilitychange

      // If we didn't want to pause but the audio paused → likely an interruption
      console.log(
        "[Lifecycle] Unexpected pause (iOS interruption?) — will retry",
      );
      if (iosInterruptionTimerRef) clearTimeout(iosInterruptionTimerRef);
      iosInterruptionTimerRef = setTimeout(() => {
        const audio = audioManager.getElement();
        if (audio.paused && userWantsToPlayRef.current) {
          audio.play().catch((err: Error) => {
            console.warn(
              "[Lifecycle] iOS interruption resume failed:",
              err.message,
            );
          });
        }
      }, 1000);
    };

    // -----------------------------------------------------------------------
    // Android: live streams sometimes fire 'ended' after an interruption.
    // Immediately reconnect.
    // -----------------------------------------------------------------------
    const handleAudioEnded = () => {
      if (!userWantsToPlayRef.current) return;
      console.log(
        "[Lifecycle] Stream ended (Android interruption) — reconnecting",
      );
      audioManager.reconnect().catch((err: Error) => {
        console.warn("[Lifecycle] Reconnect after ended failed:", err.message);
      });
    };

    const audio = audioManager.getElement();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("focus", handleFocus);
    audio.addEventListener("pause", handleAudioPause);
    audio.addEventListener("ended", handleAudioEnded);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("focus", handleFocus);
      audio.removeEventListener("pause", handleAudioPause);
      audio.removeEventListener("ended", handleAudioEnded);
      if (iosInterruptionTimerRef) clearTimeout(iosInterruptionTimerRef);
    };
  }, [onResumeNeeded]);

  // Reset resumeAttemptedRef when playback actually resumes
  useEffect(() => {
    if (isPlaying) {
      resumeAttemptedRef.current = false;
    }
  }, [isPlaying]);
}
