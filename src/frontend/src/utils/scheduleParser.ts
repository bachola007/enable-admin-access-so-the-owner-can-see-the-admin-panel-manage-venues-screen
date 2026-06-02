import type { AzuraCastScheduleItem, Show } from "@/types/schedule";

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// Placeholder images for shows
const SHOW_IMAGES = [
  "/assets/generated/show-placeholder-1.dim_800x450.png",
  "/assets/generated/show-placeholder-2.dim_800x450.png",
];

/**
 * Parse AzuraCast /schedule API response into structured Show objects.
 * Each item in the array represents a single scheduled block (playlist or streamer).
 */
export function parseScheduleItems(items: AzuraCastScheduleItem[]): Show[] {
  console.log("=== [parseScheduleItems] START PARSING ===");
  console.log("[parseScheduleItems] Input items count:", items.length);

  const shows: Show[] = [];

  try {
    for (const [index, item] of items.entries()) {
      try {
        console.log(
          `[parseScheduleItems] Processing item ${index + 1}/${items.length}:`,
          {
            id: item.id,
            type: item.type,
            name: item.name,
            title: item.title,
            start: item.start,
            end: item.end,
            start_timestamp: item.start_timestamp,
            end_timestamp: item.end_timestamp,
            is_now: item.is_now,
          },
        );

        if (!item.start_timestamp || !item.end_timestamp) {
          console.warn(
            `[parseScheduleItems] Item ${item.id} missing timestamps, skipping`,
          );
          continue;
        }

        // Derive day of week from start_timestamp (Unix epoch seconds)
        const startDate = new Date(item.start_timestamp * 1000);
        const endDate = new Date(item.end_timestamp * 1000);
        const dayNumber = startDate.getDay(); // 0=Sunday, 1=Monday, ..., 6=Saturday
        const dayName = DAY_NAMES[dayNumber];

        console.log(
          `[parseScheduleItems] Derived day: ${dayName} (${dayNumber}) from timestamp ${item.start_timestamp}`,
        );

        const timeString = formatTimeRange(startDate, endDate);
        const description =
          item.description || `${item.title || item.name} - ${item.type}`;
        const genres = extractGenres(item.name || item.title);
        const imageIndex = item.id % SHOW_IMAGES.length;
        const image = SHOW_IMAGES[imageIndex];

        const show: Show = {
          id: `${item.id}-${item.start_timestamp}`,
          title: item.title || item.name,
          description,
          genres,
          day: dayName,
          dayNumber,
          time: timeString,
          startTime: startDate,
          endTime: endDate,
          image,
          playlistId: item.id,
          scheduleItemId: item.id,
          isRecurring: true,
          isLive: item.is_now === true,
        };

        console.log("[parseScheduleItems] Created show:", {
          id: show.id,
          title: show.title,
          day: show.day,
          time: show.time,
          isLive: show.isLive,
        });

        shows.push(show);
      } catch (itemError) {
        console.error(
          `[parseScheduleItems] Error processing item ${index + 1}:`,
          {
            error:
              itemError instanceof Error
                ? itemError.message
                : String(itemError),
            item,
          },
        );
      }
    }

    console.log("[parseScheduleItems] Total shows created:", shows.length);
    console.log(
      "[parseScheduleItems] Shows by day:",
      shows.reduce(
        (acc, show) => {
          acc[show.day] = (acc[show.day] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      ),
    );
    console.log("=== [parseScheduleItems] PARSING COMPLETE ===");

    return shows;
  } catch (error) {
    console.error("=== [parseScheduleItems] PARSING ERROR ===");
    console.error("[parseScheduleItems] Fatal error during parsing:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return [];
  }
}

/**
 * Format time range as a string, always in Eastern Time (America/New_York).
 * Appends the timezone abbreviation (EST or EDT).
 */
function formatTimeRange(startTime: Date, endTime: Date): string {
  const formatTime = (date: Date): string =>
    date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "America/New_York",
    });

  // Extract the timezone abbreviation (EST or EDT) from the start time
  const partsWithTz = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/New_York",
    timeZoneName: "short",
  }).formatToParts(startTime);

  const tzPart = partsWithTz.find((p) => p.type === "timeZoneName");
  const tzAbbrev = tzPart?.value ?? "ET";

  return `${formatTime(startTime)} - ${formatTime(endTime)} ${tzAbbrev}`;
}

/**
 * Extract genres from show name
 */
function extractGenres(name: string): string[] {
  const genres: string[] = [];
  const nameLower = (name || "").toLowerCase();

  const genreKeywords: Record<string, string[]> = {
    Rhumba: ["rhumba", "rumba"],
    Soukous: ["soukous"],
    Ndombolo: ["ndombolo"],
    "Afro Zouk": ["zouk", "afro zouk"],
    Live: ["live"],
    "DJ Mix": ["dj", "mix"],
  };

  for (const [genre, keywords] of Object.entries(genreKeywords)) {
    if (keywords.some((keyword) => nameLower.includes(keyword))) {
      genres.push(genre);
    }
  }

  if (genres.length === 0) {
    genres.push("Rhumba");
  }

  return genres;
}

// Keep legacy export for any remaining references (no-op wrapper)
export function parsePlaylistsToShows(_playlists: unknown[]): Show[] {
  console.warn(
    "[parsePlaylistsToShows] This function is deprecated. Use parseScheduleItems instead.",
  );
  return [];
}
