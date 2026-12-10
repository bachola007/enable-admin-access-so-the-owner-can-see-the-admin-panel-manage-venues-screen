import { useCallback, useEffect, useRef, useState } from "react";

interface NowPlayingData {
  now_playing?: {
    song?: {
      art?: string;
      title?: string;
      artist?: string;
      text?: string;
    };
    live?: {
      is_live?: boolean;
      streamer_name?: string;
    };
    playlist?: string;
  };
}

export type NotificationType = "track" | "mix" | "live";

interface NotificationInfo {
  type: NotificationType;
  title: string;
  artist: string;
}

/**
 * Register Periodic Background Sync as a fallback so the service worker can
 * still check for track changes when the app is closed. The server is now the
 * primary mechanism (it detects track changes and sends pushes); this is only
 * a fallback for platforms that support it.
 */
async function registerPeriodicBackgroundSync() {
  if (!("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    // @ts-ignore — periodicSync is not yet in all TS lib types
    if ("periodicSync" in registration) {
      // @ts-ignore
      await registration.periodicSync.register("check-now-playing", {
        minInterval: 5 * 60 * 1000, // 5 minutes (minimum allowed)
      });
      console.log(
        "[Notifications] Periodic background sync registered (fallback)",
      );
    }
  } catch (err) {
    // Not available on all platforms — iOS and some browsers don't support it
    console.warn("[Notifications] Periodic sync not available:", err);
  }
}

export function useNotifications(nowPlaying: NowPlayingData | undefined) {
  const [showNotification, setShowNotification] = useState(false);
  const [currentNotification, setCurrentNotification] =
    useState<NotificationInfo | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermission>("default");
  const previousTrackRef = useRef<string>("");
  const previousShowTypeRef = useRef<string>("");
  const notificationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const permissionRequestedRef = useRef(false);

  // Sync permission state
  useEffect(() => {
    if ("Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  const requestPermission = async () => {
    if (!("Notification" in window)) return false;
    if (Notification.permission === "granted") {
      // Already granted — make sure periodic sync is registered (fallback)
      registerPeriodicBackgroundSync();
      return true;
    }
    if (Notification.permission === "denied") return false;
    if (permissionRequestedRef.current) return false;
    permissionRequestedRef.current = true;
    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === "granted") {
        registerPeriodicBackgroundSync();
      }
      return permission === "granted";
    } catch (error) {
      console.error("[Notifications] Permission request failed:", error);
      return false;
    }
  };

  const detectShowType = (
    data: NowPlayingData | undefined,
  ): { type: NotificationType; identifier: string } => {
    if (!data?.now_playing) return { type: "track", identifier: "" };

    const isLive = data.now_playing.live?.is_live === true;
    const streamerName = data.now_playing.live?.streamer_name;
    const playlist = data.now_playing.playlist;
    const songText = data.now_playing.song?.text;
    const songTitle = data.now_playing.song?.title || "";

    if (isLive || streamerName) {
      return { type: "live", identifier: `live-${streamerName || "unknown"}` };
    }

    const mixKeywords = ["mix", "dj set", "mixtape", "session", "live set"];
    const isMix = mixKeywords.some(
      (kw) =>
        songTitle.toLowerCase().includes(kw) ||
        (playlist || "").toLowerCase().includes(kw) ||
        (songText || "").toLowerCase().includes(kw),
    );

    if (isMix) {
      return { type: "mix", identifier: `mix-${playlist || songTitle}` };
    }

    return { type: "track", identifier: "" };
  };

  /**
   * Show the in-app track-change banner. The OS notification is delivered by
   * the server via push; this only surfaces the in-app banner while the page
   * is open.
   */
  const showTrackChange = useCallback((title: string, artist?: string) => {
    setCurrentNotification({
      type: "track",
      title,
      artist: artist || "Unknown Artist",
    });
    setShowNotification(true);
    if (notificationTimeoutRef.current) {
      clearTimeout(notificationTimeoutRef.current);
    }
    notificationTimeoutRef.current = setTimeout(() => {
      setShowNotification(false);
    }, 5000);
  }, []);

  // In-app banner only — detects track changes from the now-playing feed so
  // the banner shows while the page is open. It never posts an OS notification
  // itself; the server handles OS delivery via push.
  // biome-ignore lint/correctness/useExhaustiveDependencies: detectShowType is stable
  useEffect(() => {
    const currentTitle = nowPlaying?.now_playing?.song?.title;
    const currentArtist = nowPlaying?.now_playing?.song?.artist;

    if (!currentTitle) return;

    const { type: showType, identifier: showIdentifier } =
      detectShowType(nowPlaying);

    const trackIdentifier = `${currentTitle.trim().toLowerCase()}-${(currentArtist || "").trim().toLowerCase()}`;

    const trackChanged =
      previousTrackRef.current !== "" &&
      previousTrackRef.current !== trackIdentifier;

    const showTypeChanged =
      previousShowTypeRef.current !== "" &&
      previousShowTypeRef.current !== showIdentifier &&
      !!showIdentifier &&
      (showType === "mix" || showType === "live");

    if (trackChanged || showTypeChanged) {
      setCurrentNotification({
        type: showTypeChanged ? showType : "track",
        title: currentTitle,
        artist: currentArtist || "Unknown Artist",
      });
      setShowNotification(true);

      if (notificationTimeoutRef.current) {
        clearTimeout(notificationTimeoutRef.current);
      }
      notificationTimeoutRef.current = setTimeout(() => {
        setShowNotification(false);
      }, 5000);
    }

    if (trackIdentifier) previousTrackRef.current = trackIdentifier;
    if (showIdentifier) previousShowTypeRef.current = showIdentifier;

    return () => {
      if (notificationTimeoutRef.current) {
        clearTimeout(notificationTimeoutRef.current);
      }
    };
  }, [nowPlaying]);

  const dismissNotification = () => {
    setShowNotification(false);
    if (notificationTimeoutRef.current) {
      clearTimeout(notificationTimeoutRef.current);
    }
  };

  return {
    showNotification,
    currentNotification,
    notificationPermission,
    requestPermission,
    dismissNotification,
    showTrackChange,
  };
}
