import { Radio } from "lucide-react";
import React from "react";

interface LiveBadgeProps {
  className?: string;
}

export default function LiveBadge({ className = "" }: LiveBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold uppercase tracking-widest ${className}`}
      aria-label="Live"
    >
      <span
        className="live-pulse inline-block w-1.5 h-1.5 rounded-full bg-destructive-foreground"
        aria-hidden="true"
      />
      <Radio className="w-3 h-3" aria-hidden="true" />
      LIVE
    </span>
  );
}
