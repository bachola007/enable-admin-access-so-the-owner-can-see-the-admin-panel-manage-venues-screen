import { Music, Pause, Play } from "lucide-react";
import React from "react";
import TrackTitleMarquee from "./TrackTitleMarquee";

interface MiniPlayerProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onExpand: () => void;
  trackTitle?: string;
  artistName?: string;
  albumArtUrl?: string;
}

export default function MiniPlayer({
  isPlaying,
  onTogglePlay,
  onExpand,
  trackTitle = "Mawalking Radio",
  artistName = "Live Stream",
  albumArtUrl,
}: MiniPlayerProps) {
  return (
    <div
      className="fixed left-0 right-0 z-40 px-2"
      style={{ bottom: "calc(4rem + env(safe-area-inset-bottom, 0px))" }}
    >
      <div
        className="glass-card rounded-xl mx-auto max-w-lg shadow-2xl"
        style={{ maxWidth: "100%" }}
      >
        <div className="flex items-center gap-3 px-3 py-2">
          {/* Album Art — tappable to expand */}
          <button
            type="button"
            onClick={onExpand}
            className="flex-shrink-0 w-11 h-11 rounded-lg overflow-hidden bg-secondary flex items-center justify-center btn-press focus:outline-none focus:ring-2 focus:ring-primary"
            aria-label="Open now playing"
          >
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
              <Music className="w-5 h-5 text-primary" />
            )}
          </button>

          {/* Track Info — tappable to expand */}
          <button
            type="button"
            onClick={onExpand}
            className="flex-1 min-w-0 text-left focus:outline-none"
            aria-label="Open now playing"
          >
            <TrackTitleMarquee
              title={trackTitle}
              className="text-sm font-semibold text-foreground"
              speed={50}
            />
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {artistName}
            </p>
          </button>

          {/* Play/Pause Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePlay();
            }}
            className="flex-shrink-0 w-11 h-11 rounded-full bg-primary flex items-center justify-center btn-press focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-transparent"
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 text-primary-foreground fill-primary-foreground" />
            ) : (
              <Play className="w-5 h-5 text-primary-foreground fill-primary-foreground ml-0.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
