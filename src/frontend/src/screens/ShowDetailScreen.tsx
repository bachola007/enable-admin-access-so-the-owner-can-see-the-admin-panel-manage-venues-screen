import {
  Calendar,
  ChevronLeft,
  Clock,
  Download,
  Tag,
  User,
} from "lucide-react";
import LiveBadge from "../components/status/LiveBadge";
import type { Show } from "../types/schedule";
import { generateICS } from "../utils/ics";
import {
  convertStationTimeToLocal,
  formatTime,
} from "../utils/timezoneConverter";

interface ShowDetailScreenProps {
  show: Show;
  onBack: () => void;
}

export default function ShowDetailScreen({
  show,
  onBack,
}: ShowDetailScreenProps) {
  // show.startTime is a Date per the Show interface
  const localTime =
    show.startTime instanceof Date
      ? convertStationTimeToLocal(
          show.startTime.getHours() * 3600 +
            show.startTime.getMinutes() * 60 +
            show.startTime.getSeconds(),
          show.dayNumber,
        )
      : null;
  const displayTime = localTime ? formatTime(localTime) : show.time;

  const endDisplayTime =
    show.endTime instanceof Date ? formatTime(show.endTime) : null;

  // Use showImageUrl (future-ready field) or fall back to image
  const imageUrl = show.showImageUrl || show.image;

  const handleDownloadCalendar = () => {
    generateICS(show);
  };

  return (
    <main className="flex flex-col min-h-screen w-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-6 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="w-11 h-11 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors btn-press focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Go back"
          data-ocid="show_detail.back_button"
        >
          <ChevronLeft className="w-5 h-5 text-foreground" aria-hidden="true" />
        </button>
        <h1 className="text-lg font-bold text-foreground flex-1 min-w-0 truncate">
          Show Details
        </h1>
      </div>

      <div className="flex-1 px-4 pb-32 space-y-4">
        {/* Show Image */}
        {imageUrl && (
          <div className="w-full aspect-video rounded-2xl overflow-hidden bg-secondary shadow-xl">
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

        {/* Title & Live Badge */}
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xl font-bold text-foreground flex-1 min-w-0">
            {show.title}
          </h2>
          {show.isLive && <LiveBadge className="flex-shrink-0 mt-1" />}
        </div>

        {/* Schedule Info */}
        <div className="glass-card rounded-xl p-4 space-y-3">
          {show.day && (
            <div className="flex items-center gap-3">
              <Calendar
                className="w-4 h-4 text-primary flex-shrink-0"
                aria-hidden="true"
              />
              <span className="text-sm text-foreground">{show.day}</span>
            </div>
          )}
          {displayTime && (
            <div className="flex items-center gap-3">
              <Clock
                className="w-4 h-4 text-primary flex-shrink-0"
                aria-hidden="true"
              />
              <span className="text-sm text-foreground">{displayTime}</span>
            </div>
          )}
          {endDisplayTime && (
            <div className="flex items-center gap-3">
              <Clock
                className="w-4 h-4 text-muted-foreground flex-shrink-0"
                aria-hidden="true"
              />
              <span className="text-sm text-muted-foreground">
                Ends: {endDisplayTime}
              </span>
            </div>
          )}
        </div>

        {/* Genres */}
        {show.genres && show.genres.length > 0 && (
          <div className="glass-card rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <Tag className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="text-sm font-semibold text-foreground">
                Genres
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {show.genres.map((genre) => (
                <span
                  key={genre}
                  className="px-3 py-1 rounded-full bg-primary/20 text-primary text-xs font-medium"
                >
                  {genre}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Description */}
        {show.description && (
          <div className="glass-card rounded-xl p-4">
            <h3 className="text-sm font-semibold text-foreground mb-2">
              About this show
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {show.description}
            </p>
          </div>
        )}

        {/* Host Info — uses hostName from future-ready field */}
        {show.hostName && (
          <div className="glass-card rounded-xl p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                <User className="w-5 h-5 text-primary" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Hosted by</p>
                <p className="text-sm font-semibold text-foreground">
                  {show.hostName}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Calendar Download */}
        <button
          type="button"
          onClick={handleDownloadCalendar}
          className="w-full flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-primary text-primary-foreground font-semibold text-sm transition-all duration-200 btn-press focus:outline-none focus:ring-2 focus:ring-ring"
          data-ocid="show_detail.add_to_calendar_button"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Add to Calendar
        </button>
      </div>
    </main>
  );
}
