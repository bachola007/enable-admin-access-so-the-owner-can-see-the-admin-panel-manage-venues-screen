import { useEffect } from "react";
import * as audioManager from "../audio/audioManager";

interface NowPlayingMeta {
  title?: string;
  artist?: string;
  albumArt?: string;
}

interface UseMediaSessionProps {
  /** Legacy prop kept for API compatibility — audioManager is used directly */
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  nowPlaying: NowPlayingMeta;
  isPlaying: boolean;
  onTogglePlay: () => void;
}

const isSupported =
  typeof navigator !== "undefined" && "mediaSession" in navigator;

function trySetAction(
  action: MediaSessionAction,
  handler: MediaSessionActionHandler | null,
) {
  try {
    navigator.mediaSession.setActionHandler(action, handler);
  } catch {
    // Some browsers don't support all actions — ignore silently
  }
}

/**
 * Full Media Session API integration.
 *
 * - Sets track metadata so the OS lock screen / notification shade shows the
 *   current song name, artist, and album artwork.
 * - Sets playbackState so the OS knows whether we are playing or paused.
 * - Registers play/pause/stop handlers so hardware media buttons and OS
 *   controls can control playback even when the screen is locked.
 * - Registers no-op handlers for seekbackward/seekforward/previoustrack/
 *   nexttrack so the OS doesn't hide those controls (live stream).
 */
export function useMediaSession({
  nowPlaying,
  isPlaying,
  onTogglePlay,
}: UseMediaSessionProps) {
  // --------------------------------------------------------------------------
  // Metadata — update whenever now-playing changes
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!isSupported) return;

    const artwork: MediaImage[] = [];

    if (nowPlaying.albumArt) {
      artwork.push({
        src: nowPlaying.albumArt,
        sizes: "512x512",
        type: "image/jpeg",
      });
    }

    // App icon fallbacks (multiple sizes for better OS compatibility)
    artwork.push(
      {
        src: "/assets/generated/mawalking-icon-512.dim_512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/assets/generated/mawalking-icon-192.dim_192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/assets/ChatGPT Image Feb 7, 2026 at 05_57_39 PM.png",
        sizes: "256x256",
        type: "image/png",
      },
    );

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: nowPlaying.title || "Mawalking Radio",
        artist: nowPlaying.artist || "Live Rhumba",
        album: "Mawalking Radio – Live Stream",
        artwork,
      });
    } catch (err) {
      console.warn("[MediaSession] Failed to set metadata:", err);
    }
  }, [nowPlaying.title, nowPlaying.artist, nowPlaying.albumArt]);

  // --------------------------------------------------------------------------
  // Playback state
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!isSupported) return;
    try {
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    } catch (err) {
      console.warn("[MediaSession] Failed to set playbackState:", err);
    }
  }, [isPlaying]);

  // --------------------------------------------------------------------------
  // Action handlers — registered once, reference latest values via closure ref
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!isSupported) return;

    const handlePlay = () => {
      audioManager.play().catch((err: Error) => {
        console.warn("[MediaSession] play action failed:", err.message);
      });
      // Notify React state via the parent callback
      if (!isPlaying) onTogglePlay();
    };

    const handlePause = () => {
      audioManager.pause();
      if (isPlaying) onTogglePlay();
    };

    const handleStop = () => {
      audioManager.pause();
      if (isPlaying) onTogglePlay();
    };

    // No-ops for live stream — keep the buttons visible in the OS UI
    const noop = () => {};

    trySetAction("play", handlePlay);
    trySetAction("pause", handlePause);
    trySetAction("stop", handleStop);
    trySetAction("seekbackward", noop);
    trySetAction("seekforward", noop);
    trySetAction("previoustrack", noop);
    trySetAction("nexttrack", noop);

    return () => {
      trySetAction("play", null);
      trySetAction("pause", null);
      trySetAction("stop", null);
      trySetAction("seekbackward", null);
      trySetAction("seekforward", null);
      trySetAction("previoustrack", null);
      trySetAction("nexttrack", null);
    };
  }, [isPlaying, onTogglePlay]);

  return { isSupported };
}
