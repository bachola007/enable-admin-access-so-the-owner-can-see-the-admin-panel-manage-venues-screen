import type { AzuraCastScheduleItem, Show } from "@/types/schedule";
import { parseScheduleItems } from "@/utils/scheduleParser";
import { useQuery } from "@tanstack/react-query";

const AZURACAST_SCHEDULE_URL =
  "https://www.mawalkingradio.app/api/station/mawalking_radio/schedule";
const REFETCH_INTERVAL = 60 * 1000; // 60 seconds
const STALE_TIME = 55 * 1000; // slightly less than refetch interval
const CACHE_TIME = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Fetch and parse schedule data directly from the AzuraCast API endpoint.
 * No backend actor required — this is a direct HTTP call from the frontend.
 */
export function useScheduleData() {
  return useQuery<Show[]>({
    queryKey: ["schedule"],
    queryFn: async () => {
      console.log("=== [useScheduleData] START FETCH ===");
      console.log("[useScheduleData] Timestamp:", new Date().toISOString());
      console.log("[useScheduleData] Fetching from:", AZURACAST_SCHEDULE_URL);

      try {
        const response = await fetch(AZURACAST_SCHEDULE_URL, {
          method: "GET",
          headers: {
            Accept: "application/json",
          },
        });

        console.log("[useScheduleData] HTTP response status:", response.status);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data: AzuraCastScheduleItem[] = await response.json();

        console.log(
          "[useScheduleData] Parsed JSON, item count:",
          Array.isArray(data) ? data.length : "not an array",
        );
        console.log(
          "[useScheduleData] Sample item:",
          Array.isArray(data) && data.length > 0
            ? JSON.stringify(data[0])
            : "none",
        );

        if (!Array.isArray(data)) {
          console.error(
            "[useScheduleData] Unexpected response format (not an array):",
            typeof data,
          );
          throw new Error("Unexpected API response format");
        }

        const shows = parseScheduleItems(data);
        console.log("[useScheduleData] Parsed shows count:", shows.length);

        // Cache to localStorage with timestamp
        try {
          const cacheData = {
            timestamp: Date.now(),
            shows,
          };
          localStorage.setItem("schedule-cache", JSON.stringify(cacheData));
          console.log("[useScheduleData] Cached schedule data:", {
            timestamp: new Date(cacheData.timestamp).toISOString(),
            showCount: shows.length,
          });
        } catch (e) {
          console.warn("[useScheduleData] Failed to cache schedule data:", e);
        }

        console.log("=== [useScheduleData] FETCH SUCCESS ===");
        return shows;
      } catch (error) {
        console.error("=== [useScheduleData] FETCH ERROR ===");
        console.error("[useScheduleData] Error details:", {
          name: error instanceof Error ? error.name : "Unknown",
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        });

        // Try to load from localStorage cache as fallback
        console.log("[useScheduleData] Attempting to load from cache...");
        try {
          const cached = localStorage.getItem("schedule-cache");
          if (cached) {
            console.log("[useScheduleData] Cache found, parsing...");
            const parsedCache = JSON.parse(cached);
            const { shows, timestamp } = parsedCache;
            const cacheAgeMinutes = Math.floor(
              (Date.now() - timestamp) / 1000 / 60,
            );

            console.log("[useScheduleData] Cache details:", {
              timestamp: new Date(timestamp).toISOString(),
              ageMinutes: cacheAgeMinutes,
              showCount: shows?.length || 0,
            });

            if (!shows || !Array.isArray(shows)) {
              console.error("[useScheduleData] Invalid cache structure");
              throw new Error("Invalid cache structure");
            }

            // Reconstruct Date objects from serialized strings
            const reconstructedShows: Show[] = shows.map((show: any) => ({
              ...show,
              startTime: new Date(show.startTime),
              endTime: new Date(show.endTime),
            }));

            console.log(
              "[useScheduleData] Using cached schedule data, count:",
              reconstructedShows.length,
            );
            return reconstructedShows;
          }
          console.log("[useScheduleData] No cache found in localStorage");
        } catch (cacheError) {
          console.error("[useScheduleData] Cache load error:", {
            name: cacheError instanceof Error ? cacheError.name : "Unknown",
            message:
              cacheError instanceof Error
                ? cacheError.message
                : String(cacheError),
          });
        }

        console.warn(
          "[useScheduleData] Returning empty array — no data from API or cache",
        );
        console.log("=== [useScheduleData] END (EMPTY RESULT) ===");
        return [];
      }
    },
    // No actor dependency — fetch immediately
    enabled: true,
    staleTime: STALE_TIME,
    gcTime: CACHE_TIME,
    refetchInterval: REFETCH_INTERVAL,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
    placeholderData: (previousData) => previousData,
  });
}

/**
 * Get cache status information
 */
export function useScheduleCacheStatus() {
  const { data, isError } = useScheduleData();

  const getCacheAge = (): string | null => {
    try {
      const cached = localStorage.getItem("schedule-cache");
      if (cached) {
        const { timestamp } = JSON.parse(cached);
        const ageMinutes = Math.floor((Date.now() - timestamp) / 1000 / 60);
        if (ageMinutes < 60) {
          return `${ageMinutes} minute${ageMinutes !== 1 ? "s" : ""} ago`;
        }
        const ageHours = Math.floor(ageMinutes / 60);
        return `${ageHours} hour${ageHours !== 1 ? "s" : ""} ago`;
      }
    } catch (e) {
      console.warn("[useScheduleCacheStatus] Error getting cache age:", e);
    }
    return null;
  };

  const cacheAge = getCacheAge();
  const isUsingCache = isError && !!data && data.length > 0;

  return {
    isUsingCache,
    cacheAge,
    lastUpdated: null,
  };
}
