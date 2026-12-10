import { AlertCircle, RefreshCw } from "lucide-react";
import { useState } from "react";
import Schedule from "../components/schedule/Schedule";
import ScheduleCacheStatus from "../components/shows/ScheduleCacheStatus";
import ScheduleLoadingSkeleton from "../components/shows/ScheduleLoadingSkeleton";
import {
  useScheduleCacheStatus,
  useScheduleData,
} from "../hooks/useScheduleQueries";
import type { Show } from "../types/schedule";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const GENRES = ["Rhumba", "Soukous", "Ndombolo", "Afrobeat", "Jazz", "Gospel"];

interface BrowseShowsScreenProps {
  onShowClick?: (show: Show) => void;
}

export default function BrowseShowsScreen({
  onShowClick,
}: BrowseShowsScreenProps) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);

  const {
    data: shows = [],
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useScheduleData();

  const { isUsingCache, cacheAge } = useScheduleCacheStatus();

  const filteredShows = shows.filter((show) => {
    if (selectedDay && show.day !== selectedDay) return false;
    if (selectedGenre && !show.genres?.includes(selectedGenre)) return false;
    return true;
  });

  return (
    <main className="flex flex-col min-h-screen w-full">
      <div className="px-4 pt-6 pb-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-foreground">Shows</h1>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="w-11 h-11 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors btn-press disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label="Refresh schedule"
            data-ocid="schedule.refresh_button"
          >
            <RefreshCw
              className={`w-4 h-4 text-muted-foreground ${isFetching ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Cache Status */}
        {isUsingCache && <ScheduleCacheStatus cacheAge={cacheAge} />}

        {/* Day Filter */}
        <div className="mb-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            Day
          </p>
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className={`flex-shrink-0 min-h-[44px] px-4 rounded-full text-sm font-medium transition-all duration-200 btn-press ${
                selectedDay === null
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground"
              }`}
              data-ocid="schedule.day_filter.all"
            >
              All
            </button>
            {DAYS.map((day) => (
              <button
                type="button"
                key={day}
                onClick={() => setSelectedDay(selectedDay === day ? null : day)}
                className={`flex-shrink-0 min-h-[44px] px-4 rounded-full text-sm font-medium transition-all duration-200 btn-press ${
                  selectedDay === day
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
                data-ocid={`schedule.day_filter.${day.toLowerCase()}`}
              >
                {day.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>

        {/* Genre Filter */}
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            Genre
          </p>
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
            <button
              type="button"
              onClick={() => setSelectedGenre(null)}
              className={`flex-shrink-0 min-h-[44px] px-4 rounded-full text-sm font-medium transition-all duration-200 btn-press ${
                selectedGenre === null
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground"
              }`}
              data-ocid="schedule.genre_filter.all"
            >
              All
            </button>
            {GENRES.map((genre) => (
              <button
                type="button"
                key={genre}
                onClick={() =>
                  setSelectedGenre(selectedGenre === genre ? null : genre)
                }
                className={`flex-shrink-0 min-h-[44px] px-4 rounded-full text-sm font-medium transition-all duration-200 btn-press ${
                  selectedGenre === genre
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
                data-ocid={`schedule.genre_filter.${genre.toLowerCase()}`}
              >
                {genre}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-4 pb-32">
        {isLoading ? (
          <ScheduleLoadingSkeleton />
        ) : isError ? (
          <div
            className="flex flex-col items-center justify-center py-12 text-center"
            data-ocid="schedule.error_state"
          >
            <AlertCircle
              className="w-10 h-10 text-destructive mb-3"
              aria-hidden="true"
            />
            <p className="text-foreground font-semibold mb-1">
              Failed to load schedule
            </p>
            <p className="text-muted-foreground text-sm mb-4">
              Check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="min-h-[44px] px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm btn-press"
              data-ocid="schedule.error_state.retry_button"
            >
              Retry
            </button>
          </div>
        ) : (
          <Schedule shows={filteredShows} onShowClick={onShowClick} />
        )}
      </div>
    </main>
  );
}
