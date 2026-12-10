import {
  ChevronDown,
  Loader2,
  Moon,
  Music,
  Pause,
  Play,
  Volume2,
} from "lucide-react";
import type React from "react";
import { useState } from "react";
import ShareButton from "../components/ShareButton";
import TrackTitleMarquee from "../components/player/TrackTitleMarquee";
import VolumeSlider from "../components/player/VolumeSlider";
import { useSleepTimer } from "../hooks/useSleepTimer";

interface NowPlayingScreenProps {
  isPlaying: boolean;
  isLoading: boolean;
  onTogglePlay: () => void;
  onClose: () => void;
  trackTitle?: string;
  artistName?: string;
  albumArtUrl?: string;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  onSleepTimerPause?: () => void;
}

const SLEEP_OPTIONS = [
  { label: "Off", minutes: 0 },
  { label: "15 min", minutes: 15 },
  { label: "30 min", minutes: 30 },
  { label: "45 min", minutes: 45 },
  { label: "60 min", minutes: 60 },
];

export default function NowPlayingScreen({
  isPlaying,
  isLoading,
  onTogglePlay,
  onClose,
  trackTitle = "Mawalking Radio",
  artistName = "Live Rhumba",
  albumArtUrl,
  audioRef,
  onSleepTimerPause,
}: NowPlayingScreenProps) {
  const [selectedMinutes, setSelectedMinutes] = useState(0);

  const {
    timeRemaining,
    isActive: sleepTimerActive,
    startTimer,
    cancelTimer,
  } = useSleepTimer(audioRef, {
    onTimerElapsed: () => {
      onSleepTimerPause?.();
    },
  });

  const handleSleepOption = (minutes: number) => {
    setSelectedMinutes(minutes);
    if (minutes === 0) {
      cancelTimer();
    } else {
      startTimer(minutes);
    }
  };

  const formatTimeRemaining = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <main className="flex flex-col min-h-screen w-full px-4 pt-4 pb-28">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <button
          type="button"
          onClick={onClose}
          className="w-11 h-11 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors btn-press focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Close now playing"
        >
          <ChevronDown className="w-5 h-5 text-foreground" aria-hidden="true" />
        </button>
        <h1 className="text-sm font-bold text-foreground uppercase tracking-widest">
          Now Playing
        </h1>
        <ShareButton className="text-muted-foreground hover:text-foreground" />
      </div>

      {/* Album Art */}
      <div className="flex-shrink-0 w-full max-w-xs mx-auto mb-8">
        <div className="aspect-square rounded-2xl overflow-hidden bg-secondary shadow-2xl">
          {albumArtUrl ? (
            <img
              src={albumArtUrl}
              alt="Album art"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Music className="w-16 h-16 text-primary/60" aria-hidden="true" />
            </div>
          )}
        </div>
      </div>

      {/* Track Info */}
      <div className="mb-8 text-center">
        <TrackTitleMarquee
          title={trackTitle}
          className="text-xl font-bold text-foreground mb-2"
          speed={50}
        />
        <p className="text-sm text-muted-foreground">{artistName}</p>
      </div>

      {/* Play Controls */}
      <div className="flex items-center justify-center gap-6 mb-8">
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={isLoading}
          className="w-16 h-16 rounded-full bg-primary flex items-center justify-center shadow-lg transition-all duration-200 btn-press focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-transparent disabled:opacity-70"
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isLoading ? (
            <Loader2
              className="w-7 h-7 text-white animate-spin"
              aria-hidden="true"
            />
          ) : isPlaying ? (
            <Pause
              className="w-7 h-7 text-white fill-white"
              aria-hidden="true"
            />
          ) : (
            <Play
              className="w-7 h-7 text-white fill-white ml-1"
              aria-hidden="true"
            />
          )}
        </button>
      </div>

      {/* Volume */}
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <Volume2
            className="w-4 h-4 text-muted-foreground flex-shrink-0"
            aria-hidden="true"
          />
          <VolumeSlider audioRef={audioRef} />
        </div>
      </div>

      {/* Sleep Timer */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Moon className="w-4 h-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-semibold text-foreground">
            Sleep Timer
          </span>
          {sleepTimerActive && timeRemaining > 0 && (
            <span className="ml-auto text-xs font-mono text-primary">
              {formatTimeRemaining(timeRemaining)}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {SLEEP_OPTIONS.map(({ label, minutes }) => (
            <button
              type="button"
              key={minutes}
              onClick={() => handleSleepOption(minutes)}
              className={`
                flex-1 min-w-[60px] min-h-[44px] rounded-lg text-xs font-semibold transition-all duration-200 btn-press
                ${
                  selectedMinutes === minutes
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground hover:text-foreground hover:bg-secondary/80"
                }
              `}
              aria-pressed={selectedMinutes === minutes}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
