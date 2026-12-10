import { Toaster } from "@/components/ui/sonner";
import { Loader2, Shield } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import * as audioManager from "./audio/audioManager";
import { useAdminRole } from "./hooks/useAdminRole";
import {
  InternetIdentityProvider,
  useInternetIdentity,
} from "./hooks/useInternetIdentity";

// Minimal local Venue type — full type lives in the backend module
interface Venue {
  id: string;
}
import {
  loadPlaybackState,
  savePlaybackState,
  shouldOfferResume,
} from "./audio/playbackState";
import InstallPrompt from "./components/InstallPrompt";
import TrackNotification from "./components/TrackNotification";
import BottomTabNav from "./components/navigation/BottomTabNav";
import MiniPlayer from "./components/player/MiniPlayer";
import { useActor } from "./hooks/useActor";
import { useAppLifecyclePlaybackRecovery } from "./hooks/useAppLifecyclePlaybackRecovery";
import { useBackgroundAudioHeartbeat } from "./hooks/useBackgroundAudioHeartbeat";
import { useMediaSession } from "./hooks/useMediaSession";
import { useNotifications } from "./hooks/useNotifications";
import { usePhoneCallInterruption } from "./hooks/usePhoneCallInterruption";
import { useNowPlaying, useStreamUrl } from "./hooks/useQueries";
import { useStreamInterruptionRecovery } from "./hooks/useStreamInterruptionRecovery";
import { useUserLocation } from "./hooks/useUserLocation";
import { useVenueProximityNotifications } from "./hooks/useVenueProximityNotifications";
import { useNearbyVenues } from "./hooks/useVenueQueries";
import { useWakeLock } from "./hooks/useWakeLock";
import AdminVenuesScreen from "./screens/AdminVenuesScreen";
import BrowseShowsScreen from "./screens/BrowseShowsScreen";
import HomeLiveScreen from "./screens/HomeLiveScreen";
import NowPlayingScreen from "./screens/NowPlayingScreen";
import SettingsAboutScreen from "./screens/SettingsAboutScreen";
import ShowDetailScreen from "./screens/ShowDetailScreen";
import VenueDetailScreen from "./screens/VenueDetailScreen";
import VenueSubmitScreen from "./screens/VenueSubmitScreen";
import VenuesListScreen from "./screens/VenuesListScreen";
import type { Show } from "./types/schedule";

type View =
  | "home"
  | "now-playing"
  | "browse"
  | "settings"
  | "show-detail"
  | "venues-list"
  | "venue-detail"
  | "venue-submit"
  | "admin-venues";

type TabId = "home" | "shows" | "venues" | "settings";

function AppContent() {
  const [currentView, setCurrentView] = useState<View>("home");
  const [selectedShow, setSelectedShow] = useState<Show | null>(null);
  const [selectedVenue, setSelectedVenue] = useState<Venue | null>(null);

  // Audio state — driven by audioManager singleton events
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackState, setPlaybackState] = useState<string>("idle");
  const [_errorMessage, setErrorMessage] = useState("");

  // Track whether user explicitly wants to play (guards auto-resume logic)
  const [userWantsToPlay, setUserWantsToPlay] = useState(false);

  // Whether to show a "Resume playback?" prompt on first load
  const [showResumePrompt, setShowResumePrompt] = useState(false);

  // Authentication + admin status (backend-authoritative via checkIsAdmin)
  const { isAuthenticated } = useInternetIdentity();
  const { isAdmin, isLoading: isAdminLoading } = useAdminRole();

  // Backend health check — proactive, non-blocking, 5s timeout
  const { actor } = useActor();
  const [_backendHealthy, setBackendHealthy] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function check() {
      if (!actor) {
        if (!cancelled) setBackendHealthy(false);
        return;
      }
      try {
        const result = await Promise.race([
          actor.healthCheck(),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("timeout")), 5000);
          }),
        ]);
        if (!cancelled)
          setBackendHealthy(result === true || result === undefined);
      } catch {
        if (!cancelled) setBackendHealthy(false);
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    check();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [actor]);

  const { data: streamUrl } = useStreamUrl();
  const { data: nowPlaying } = useNowPlaying();

  // Wake lock — keeps screen on while streaming (best-effort, Android/Chrome)
  useWakeLock(userWantsToPlay);

  // Stable ref for event-handler closures
  const userWantsToPlayRef = useRef(userWantsToPlay);
  useEffect(() => {
    userWantsToPlayRef.current = userWantsToPlay;
  }, [userWantsToPlay]);

  // On mount: check for a recent session and offer to resume
  useEffect(() => {
    if (shouldOfferResume()) {
      setShowResumePrompt(true);
    }
    // Apply persisted volume
    const saved = loadPlaybackState();
    audioManager.setVolume(saved.volume);
  }, []);

  // If a new streamUrl arrives from the backend, update the singleton src
  useEffect(() => {
    if (streamUrl) {
      const audio = audioManager.getElement();
      // Only update if different to avoid interrupting active playback
      if (audio.src !== streamUrl) {
        audio.src = streamUrl;
      }
    }
  }, [streamUrl]);

  // Attach audio element event listeners to sync React state
  useEffect(() => {
    const audio = audioManager.getElement();

    const handlePlay = () => {
      setIsPlaying(true);
      setPlaybackState("playing");
      savePlaybackState(true, audio.volume);
    };
    const handlePause = () => {
      setIsPlaying(false);
      setPlaybackState("paused");
      savePlaybackState(false, audio.volume);
    };
    const handleError = () => {
      setPlaybackState("error");
      setErrorMessage("Failed to load stream. Please try again.");
      savePlaybackState(false, audio.volume);
    };
    const handleWaiting = () => setPlaybackState("buffering");
    const handleCanPlay = () => {
      if (!audio.paused) setPlaybackState("playing");
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setPlaybackState("reconnecting");
      savePlaybackState(false, audio.volume);
    };

    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("error", handleError);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("canplay", handleCanPlay);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("error", handleError);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("canplay", handleCanPlay);
      audio.removeEventListener("ended", handleEnded);
    };
  }, []);

  // Location & nearby venues for proximity notifications (25-mile radius)
  const { location } = useUserLocation();
  const { data: proximityVenues = [] } = useNearbyVenues(
    location?.latitude ?? null,
    location?.longitude ?? null,
    25,
  );

  // Track-change notifications
  const {
    showNotification,
    currentNotification,
    notificationPermission,
    dismissNotification,
    requestPermission,
    showTrackChange,
  } = useNotifications(nowPlaying);

  // Venue proximity push notifications
  useVenueProximityNotifications(
    location ?? null,
    proximityVenues,
    notificationPermission,
  );

  // Listen for venue-nearby custom events and show an in-app toast
  useEffect(() => {
    const handleVenueNearby = (event: Event) => {
      const customEvent = event as CustomEvent<{ venueName: string }>;
      const name = customEvent.detail?.venueName ?? "A Rhumba venue";
      toast(`\u{1F3B6} ${name} is within 25 miles of you!`, {
        duration: 6000,
      });
    };

    window.addEventListener("venue-nearby", handleVenueNearby);
    return () => window.removeEventListener("venue-nearby", handleVenueNearby);
  }, []);

  // Listen for TRACK_CHANGED messages from the Service Worker
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "TRACK_CHANGED") {
        const { title, artist } = event.data;
        if (title) {
          toast(
            `\u{1F3B5} Now playing: ${title}${artist ? ` - ${artist}` : ""}`,
            { duration: 6000 },
          );
          // Surface the in-app banner when the server-driven push arrives.
          showTrackChange(title, artist);
        }
      }
    };

    navigator.serviceWorker.addEventListener("message", handleSwMessage);
    return () =>
      navigator.serviceWorker.removeEventListener("message", handleSwMessage);
  }, [showTrackChange]);

  // -------------------------------------------------------------------------
  // Recovery hooks — all use audioManager internally
  // -------------------------------------------------------------------------
  useAppLifecyclePlaybackRecovery({
    userWantsToPlay,
    isPlaying,
    onResumeNeeded: () => {
      if (userWantsToPlay) setPlaybackState("reconnecting");
    },
  });

  // Phone-call / audio-focus-loss interruption handling
  // Must be wired before useStreamInterruptionRecovery so the external-
  // interruption flag is set before the recovery hook's pause handler fires.
  usePhoneCallInterruption({ userWantsToPlay });

  useStreamInterruptionRecovery({
    userWantsToPlay,
    streamUrl: streamUrl || "",
    onRecoveryStateChange: (state) => setPlaybackState(state),
    onRecoveryError: (message) => setErrorMessage(message),
  });

  useBackgroundAudioHeartbeat({
    userWantsToPlay,
    streamUrl: streamUrl || "",
  });

  // -------------------------------------------------------------------------
  // Derived state
  // -------------------------------------------------------------------------
  const nowPlayingMeta = {
    title: nowPlaying?.now_playing?.song?.title,
    artist: nowPlaying?.now_playing?.song?.artist,
    albumArt: nowPlaying?.now_playing?.song?.art,
  };

  // -------------------------------------------------------------------------
  // Playback control
  // -------------------------------------------------------------------------
  const handleTogglePlay = () => {
    if (isPlaying) {
      setUserWantsToPlay(false);
      audioManager.pause();
    } else {
      setUserWantsToPlay(true);
      setPlaybackState("connecting");
      setShowResumePrompt(false);
      requestPermission();
      audioManager.play().catch(() => {
        setPlaybackState("error");
        setErrorMessage("Failed to start playback. Please try again.");
      });
    }
  };

  const handleResume = () => {
    setShowResumePrompt(false);
    handleTogglePlay();
  };

  const handleDismissResume = () => {
    setShowResumePrompt(false);
  };

  // Media Session API — enables lock screen controls and background playback
  useMediaSession({
    nowPlaying: nowPlayingMeta,
    isPlaying,
    onTogglePlay: handleTogglePlay,
  });

  const handleSleepTimerPause = () => {
    setUserWantsToPlay(false);
  };

  // -------------------------------------------------------------------------
  // Navigation
  // -------------------------------------------------------------------------
  const handleNavigate = (view: View) => {
    setCurrentView(view);
  };

  const handleTabChange = (tab: TabId) => {
    if (tab === "home") setCurrentView("home");
    else if (tab === "shows") setCurrentView("browse");
    else if (tab === "venues") setCurrentView("venues-list");
    else if (tab === "settings") setCurrentView("settings");
  };

  const getActiveTab = (): TabId => {
    if (currentView === "home" || currentView === "now-playing") return "home";
    if (currentView === "browse" || currentView === "show-detail")
      return "shows";
    if (
      currentView === "venues-list" ||
      currentView === "venue-detail" ||
      currentView === "venue-submit"
    )
      return "venues";
    return "settings";
  };

  const isLoading =
    playbackState === "connecting" ||
    playbackState === "buffering" ||
    playbackState === "reconnecting";

  // A stable ref to the singleton for components that still accept audioRef
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    audioRef.current = audioManager.getElement();
  }, []);

  return (
    <div className="flex flex-col min-h-screen w-full overflow-x-hidden">
      {/*
        NOTE: The <audio> element is NOT rendered here. It lives in audioManager
        as a module-level singleton appended to document.body. This ensures iOS
        Safari keeps background-audio privileges across React re-renders.
      */}

      <InstallPrompt />

      {/* Resume prompt — shown on reload if user was recently playing */}
      {showResumePrompt && (
        <div
          className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between gap-3 px-4 py-3 bg-card border-b border-border"
          data-ocid="resume_prompt"
        >
          <span className="text-sm text-foreground font-medium">
            🎵 Resume Mawalking Radio?
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleResume}
              className="text-xs font-semibold text-primary underline underline-offset-2"
              data-ocid="resume_prompt.confirm_button"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={handleDismissResume}
              className="text-xs text-muted-foreground"
              data-ocid="resume_prompt.cancel_button"
            >
              Not now
            </button>
          </div>
        </div>
      )}

      {/* In-app track change notification banner */}
      {showNotification && currentNotification && (
        <TrackNotification
          title={currentNotification.title}
          artist={currentNotification.artist}
          type={
            currentNotification.type === "track"
              ? "default"
              : currentNotification.type
          }
          onDismiss={dismissNotification}
        />
      )}

      {/* Fixed Top-Left Branding */}
      <div className="fixed top-0 left-0 z-40 flex items-center gap-2 px-3 py-2 pointer-events-none">
        <img
          src="/assets/ChatGPT Image Feb 7, 2026 at 05_57_39 PM.png"
          alt="Mawalking Radio"
          className="h-10 w-auto object-contain"
          onError={(e) => {
            (e.target as HTMLImageElement).src =
              "/assets/generated/mawalking-logo-mark.dim_512x512.png";
            (e.target as HTMLImageElement).className =
              "w-8 h-8 rounded-full object-cover shadow-md";
          }}
        />
      </div>

      {/* Views */}
      {currentView === "home" && (
        <HomeLiveScreen
          isPlaying={isPlaying}
          isLoading={isLoading}
          onTogglePlay={handleTogglePlay}
          isFavorite={false}
          onToggleFavorite={() => {}}
          nowPlaying={nowPlayingMeta}
          onNavigateToVenueList={() => handleNavigate("venues-list")}
          onNavigateToVenueDetail={(venueId) => {
            setSelectedVenue({ id: venueId } as Venue);
            handleNavigate("venue-detail");
          }}
        />
      )}

      {currentView === "now-playing" && (
        <NowPlayingScreen
          isPlaying={isPlaying}
          isLoading={isLoading}
          onTogglePlay={handleTogglePlay}
          onClose={() => handleNavigate("home")}
          trackTitle={nowPlayingMeta.title}
          artistName={nowPlayingMeta.artist}
          albumArtUrl={nowPlayingMeta.albumArt}
          audioRef={audioRef as React.RefObject<HTMLAudioElement | null>}
          onSleepTimerPause={handleSleepTimerPause}
        />
      )}

      {currentView === "browse" && (
        <BrowseShowsScreen
          onShowClick={(show) => {
            setSelectedShow(show);
            handleNavigate("show-detail");
          }}
        />
      )}

      {currentView === "show-detail" && selectedShow && (
        <ShowDetailScreen
          show={selectedShow}
          onBack={() => handleNavigate("browse")}
        />
      )}

      {currentView === "settings" && (
        <SettingsAboutScreen
          onNavigateToVenueSubmit={() => handleNavigate("venue-submit")}
          onNavigateToAdminVenues={() => handleNavigate("admin-venues")}
        />
      )}

      {currentView === "venues-list" && (
        <VenuesListScreen
          onBack={() => handleNavigate("home")}
          onVenueDetail={(venueId) => {
            setSelectedVenue({ id: venueId } as Venue);
            handleNavigate("venue-detail");
          }}
        />
      )}

      {currentView === "venue-detail" && selectedVenue && (
        <VenueDetailScreen
          venueId={selectedVenue.id}
          onBack={() => handleNavigate("venues-list")}
        />
      )}

      {currentView === "venue-submit" && (
        <VenueSubmitScreen onBack={() => handleNavigate("settings")} />
      )}

      {currentView === "admin-venues" && (
        <AdminRouteGuard
          isAuthenticated={isAuthenticated}
          isAdmin={isAdmin}
          isAdminLoading={isAdminLoading}
          onGoToSettings={() => handleNavigate("settings")}
        >
          <AdminVenuesScreen onBack={() => handleNavigate("settings")} />
        </AdminRouteGuard>
      )}

      {/* Persistent UI */}
      <MiniPlayer
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        onExpand={() => handleNavigate("now-playing")}
        trackTitle={nowPlayingMeta.title}
        artistName={nowPlayingMeta.artist}
        albumArtUrl={nowPlayingMeta.albumArt}
      />
      <BottomTabNav activeTab={getActiveTab()} onTabChange={handleTabChange} />
    </div>
  );
}

/**
 * AdminRouteGuard — route protection for the admin-venues view.
 *
 * - Not authenticated → redirect to login (settings/home).
 * - Authenticated but admin check still loading → loading state.
 * - Authenticated but not admin → unauthorized state.
 * - Authenticated as admin → render the admin screen.
 *
 * The backend independently enforces admin authorization server-side; this
 * guard only controls what the frontend renders.
 */
function AdminRouteGuard({
  isAuthenticated,
  isAdmin,
  isAdminLoading,
  onGoToSettings,
  children,
}: {
  isAuthenticated: boolean;
  isAdmin: boolean;
  isAdminLoading: boolean;
  onGoToSettings: () => void;
  children: React.ReactNode;
}) {
  // Not authenticated → redirect to login (settings)
  if (!isAuthenticated) {
    return (
      <main className="flex flex-col min-h-screen w-full">
        <div className="flex flex-col items-center justify-center flex-1 px-4 py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-red-900/30 flex items-center justify-center mb-4">
            <Shield className="w-8 h-8 text-destructive" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">
            Login Required
          </h2>
          <p className="text-muted-foreground text-sm mb-6">
            Please log in with Internet Identity in Settings to access the Admin
            Panel.
          </p>
          <button
            type="button"
            onClick={onGoToSettings}
            data-ocid="admin.guard.login_button"
            className="min-h-[44px] px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm btn-press"
          >
            Go to Settings
          </button>
        </div>
      </main>
    );
  }

  // Authenticated but admin check still loading
  if (isAdminLoading) {
    return (
      <main className="flex flex-col min-h-screen w-full">
        <div
          className="flex flex-col items-center justify-center flex-1 px-4 py-16"
          data-ocid="admin.guard.loading_state"
        >
          <Loader2
            className="w-10 h-10 text-primary animate-spin mb-4"
            aria-hidden="true"
          />
          <p className="text-muted-foreground text-sm">
            Checking admin access…
          </p>
        </div>
      </main>
    );
  }

  // Authenticated but not admin → unauthorized
  if (!isAdmin) {
    return (
      <main className="flex flex-col min-h-screen w-full">
        <div
          className="flex flex-col items-center justify-center flex-1 px-4 py-16 text-center"
          data-ocid="admin.guard.unauthorized_state"
        >
          <div className="w-16 h-16 rounded-full bg-red-900/30 flex items-center justify-center mb-4">
            <Shield className="w-8 h-8 text-destructive" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">
            Unauthorized
          </h2>
          <p className="text-muted-foreground text-sm mb-6">
            Your account does not have admin access to this panel.
          </p>
          <button
            type="button"
            onClick={onGoToSettings}
            data-ocid="admin.guard.back_button"
            className="min-h-[44px] px-6 rounded-xl bg-secondary text-foreground font-semibold text-sm btn-press"
          >
            Back to Settings
          </button>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}

function App() {
  return (
    <InternetIdentityProvider>
      <AppContent />
      <Toaster theme="dark" />
    </InternetIdentityProvider>
  );
}

export default App;
