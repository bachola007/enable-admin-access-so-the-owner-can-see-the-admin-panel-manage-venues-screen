import { Disc3, Music, Radio, X } from "lucide-react";
import React, { useEffect, useState } from "react";

interface TrackNotificationProps {
  title: string;
  artist?: string;
  type?: "live" | "mix" | "default";
  onDismiss?: () => void;
}

export default function TrackNotification({
  title,
  artist,
  type = "default",
  onDismiss,
}: TrackNotificationProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      onDismiss?.();
    }, 5000);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  if (!visible) return null;

  const bgColor =
    type === "live"
      ? "bg-red-900/90 border-red-600/60"
      : type === "mix"
        ? "bg-emerald-900/90 border-emerald-600/60"
        : "bg-zinc-900/90 border-zinc-600/60";

  const Icon = type === "live" ? Radio : type === "mix" ? Disc3 : Music;
  const iconColor =
    type === "live"
      ? "text-red-400"
      : type === "mix"
        ? "text-emerald-400"
        : "text-primary";

  const label =
    type === "live"
      ? "NOW LIVE"
      : type === "mix"
        ? "NOW PLAYING"
        : "NOW PLAYING";

  return (
    <output
      className={`
        fixed top-4 left-4 right-4 z-50 max-w-sm mx-auto
        ${bgColor} border rounded-xl shadow-2xl
        backdrop-filter backdrop-blur-md
        flex items-center gap-3 px-4 py-3
        animate-in slide-in-from-top-2 duration-300
      `}
      aria-live="polite"
    >
      <div className={`flex-shrink-0 ${iconColor}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-0.5">
          {label}
        </p>
        <p className="text-sm font-semibold text-foreground truncate">
          {title}
        </p>
        {artist && (
          <p className="text-xs text-muted-foreground truncate">{artist}</p>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={() => {
            setVisible(false);
            onDismiss();
          }}
          className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors"
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4 text-muted-foreground" />
        </button>
      )}
    </output>
  );
}
