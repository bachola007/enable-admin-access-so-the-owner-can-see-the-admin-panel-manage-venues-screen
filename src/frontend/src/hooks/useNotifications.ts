import { useEffect, useRef, useState } from "react";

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
 * Register Periodic Background Sync so the service worker can poll the
 * now-playing API and show notifications even when the app is fully closed.
 * Works on Android Chrome with the app installed as a PWA.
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
      console.log("[Notifications] Periodic background sync registered");
    }
  } catch (err) {
    // Not available on all platforms — iOS and some browsers don't support it
    console.warn("[Notifications] Periodic sync not available:", err);
  }
}

/**
 * Show a notification via the Service Worker so it fires even when
 * the page is backgrounded or the screen is locked.
 */
async function showSwNotification(
  title: string,
  body: string,
  icon: string,
  tag: string,
) {
  try {
    if (!("serviceWorker" in navigator)) return;
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, {
      body,
      icon,
      badge: "/assets/generated/mawalking-icon-192.dim_192x192.png",
      tag,
      requireInteraction: false,
    });
    // Also tell the SW the current track so it can compare on next sync
    if (navigator.serviceWorker.controller) {
      const trackTitle = body.split(" - ")[0];
      const trackArtist = body.includes(" - ") ? body.split(" - ")[1] : "";
      navigator.serviceWorker.controller.postMessage({
        type: "TRACK_UPDATE",
        title: trackTitle,
        artist: trackArtist,
        art: icon,
      });
    }
  } catch (err) {
    console.warn("[Notifications] SW showNotification failed:", err);
    // Fallback to legacy Notification API (foreground only)
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        const n = new Notification(title, { body, icon, tag });
        setTimeout(() => n.close(), 5000);
      } catch (_) {
        // ignore
      }
    }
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
  const notificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const permissionRequestedRef = useRef(false);
  const lastNotificationTimeRef = useRef<number>(0);

  // Sync permission state
  useEffect(() => {
    if ("Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  const requestPermission = async () => {
    if (!("Notification" in window)) return false;
    if (Notification.permission === "granted") {
      // Already granted — make sure periodic sync is registered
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
      const now = Date.now();
      if (now - lastNotificationTimeRef.current < 10000) {
        return;
      }
      lastNotificationTimeRef.current = now;

      let notificationType: NotificationType = "track";
      let notificationTitle = "Now Playing on Mawalking Radio";
      let notificationBody = `${currentTitle}${currentArtist ? ` - ${currentArtist}` : ""}`;

      if (showTypeChanged) {
        if (showType === "live") {
          notificationType = "live";
          notificationTitle = "Live Show Starting Now!";
          notificationBody = "A new live show is starting on Mawalking Radio!";
        } else if (showType === "mix") {
          notificationType = "mix";
          notificationTitle = "New Mix Playing!";
          notificationBody = "A fresh mix is now playing on Mawalking Radio!";
        }
      }

      setCurrentNotification({
        type: notificationType,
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

      // Use Service Worker showNotification — works in background & lock screen
      if (notificationPermission === "granted") {
        const icon =
          nowPlaying?.now_playing?.song?.art ||
          "/assets/generated/mawalking-icon-192.dim_192x192.png";
        showSwNotification(
          notificationTitle,
          notificationBody,
          icon,
          `mawalking-${notificationType}`,
        );
      }
    }

    if (trackIdentifier) previousTrackRef.current = trackIdentifier;
    if (showIdentifier) previousShowTypeRef.current = showIdentifier;

    return () => {
      if (notificationTimeoutRef.current) {
        clearTimeout(notificationTimeoutRef.current);
      }
    };
  }, [nowPlaying, notificationPermission]);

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
  };
}
