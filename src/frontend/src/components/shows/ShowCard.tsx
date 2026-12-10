import { Clock } from "lucide-react";
import { useMemo } from "react";
import type { Show } from "../../types/schedule";
import { getShowTimeState } from "../../utils/showTimeState";
import LiveBadge from "../status/LiveBadge";

interface ShowCardProps {
  show: Show;
  now: Date;
  onClick?: () => void;
  itemIndex?: number;
}

export default function ShowCard({
  show,
  now,
  onClick,
  itemIndex = 0,
}: ShowCardProps) {
  const timeState = getShowTimeState(show, now);
  const isLive = timeState === "live" || show.isLive;
  const isPast = timeState === "past";

  const displayTime = useMemo(() => {
    if (show.startTime instanceof Date && show.endTime instanceof Date) {
      const formatOpts: Intl.DateTimeFormatOptions = {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "America/New_York",
      };
      const start = show.startTime.toLocaleTimeString("en-US", formatOpts);
      const end = show.endTime.toLocaleTimeString("en-US", formatOpts);
      const tzParts = new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        timeZone: "America/New_York",
        timeZoneName: "short",
      }).formatToParts(show.startTime);
      const tz = tzParts.find((p) => p.type === "timeZoneName")?.value ?? "ET";
      return `${start} - ${end} ${tz}`;
    }
    return show.time;
  }, [show.startTime, show.endTime, show.time]);

  // Use showImageUrl (future-ready field) or fall back to image
  const imageUrl = show.showImageUrl || show.image;

  return (
    <article
      onClick={onClick}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick?.()}
      className={`
        glass-card rounded-xl overflow-hidden
        transition-all duration-200
        ${onClick ? "cursor-pointer hover:border-primary/50 active:scale-[0.98]" : ""}
        ${isLive ? "show-live border-primary/60" : ""}
        ${isPast ? "show-past" : ""}
      `}
      aria-label={`${show.title}${isLive ? ", currently live" : ""}`}
      data-ocid={`schedule.show.item.${itemIndex + 1}`}
    >
      <div className="flex gap-3 p-3">
        {/* Show Image */}
        {imageUrl && (
          <div className="flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden bg-secondary">
            <img
              src={imageUrl}
              alt={show.title}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
        )}

        {/* Show Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3
              className={`text-sm font-semibold leading-tight ${
                isPast ? "text-muted-foreground" : "text-foreground"
              } line-clamp-2`}
            >
              {show.title}
            </h3>
            {isLive && <LiveBadge className="flex-shrink-0 mt-0.5" />}
          </div>

          {show.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
              {show.description}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {displayTime && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                {displayTime}
              </span>
            )}
            {show.genres && show.genres.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {show.genres.slice(0, 2).map((genre) => (
                  <span
                    key={genre}
                    className="px-1.5 py-0.5 rounded-full bg-primary/20 text-primary text-[10px] font-medium"
                  >
                    {genre}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
