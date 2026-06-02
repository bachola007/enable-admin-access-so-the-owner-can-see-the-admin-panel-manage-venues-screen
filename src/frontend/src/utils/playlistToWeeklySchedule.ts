import type { Playlist, PlaylistScheduleItem } from "@/types/schedule";

/**
 * Weekly schedule structure with shows grouped by day
 */
export interface WeeklySchedule {
  monday: ScheduleEntry[];
  tuesday: ScheduleEntry[];
  wednesday: ScheduleEntry[];
  thursday: ScheduleEntry[];
  friday: ScheduleEntry[];
  saturday: ScheduleEntry[];
  sunday: ScheduleEntry[];
}

/**
 * Individual schedule entry for a show
 */
export interface ScheduleEntry {
  playlistId: number;
  playlistName: string;
  scheduleItemId: number;
  start_time: number;
  end_time: number;
  dayNumber: number;
}

/**
 * Day number to day name mapping (0=Sunday, 1=Monday, ..., 6=Saturday)
 */
const DAY_NUMBER_TO_NAME: Record<number, keyof WeeklySchedule> = {
  0: "sunday",
  1: "monday",
  2: "tuesday",
  3: "wednesday",
  4: "thursday",
  5: "friday",
  6: "saturday",
};

/**
 * Converts AzuraCast playlist objects into a weekly schedule structure.
 *
 * This function processes an array of playlist objects, extracts their schedule_items,
 * groups shows by day of week, and sorts them by start_time within each day.
 *
 * @param playlists - Array of AzuraCast Playlist objects containing schedule_items
 * @returns WeeklySchedule object with keys for each day (monday, tuesday, etc.),
 *          each containing an array of ScheduleEntry objects sorted by start_time
 *
 * @example
 * ```typescript
 * const playlists = [
 *   {
 *     id: 1,
 *     name: "Morning Show",
 *     schedule_items: [
 *       { id: 101, start_time: 21600, end_time: 28800, days: [1, 3, 5] }
 *     ]
 *   }
 * ];
 *
 * const schedule = playlistToWeeklySchedule(playlists);
 * // Returns:
 * // {
 * //   monday: [{ playlistId: 1, playlistName: "Morning Show", ... }],
 * //   tuesday: [],
 * //   wednesday: [{ playlistId: 1, playlistName: "Morning Show", ... }],
 * //   ...
 * // }
 * ```
 *
 * Features:
 * - Safely handles missing or undefined schedule_items
 * - Groups shows by day of week (monday, tuesday, etc.)
 * - Sorts shows within each day by start_time (earliest to latest)
 * - Returns empty arrays for days with no scheduled shows
 * - Handles multiple shows on the same day
 * - Preserves start_time and end_time values from the API
 */
export function playlistToWeeklySchedule(
  playlists?: Playlist[] | null,
): WeeklySchedule {
  // Initialize empty weekly schedule structure
  const weeklySchedule: WeeklySchedule = {
    monday: [],
    tuesday: [],
    wednesday: [],
    thursday: [],
    friday: [],
    saturday: [],
    sunday: [],
  };

  // Handle missing or invalid input
  if (!playlists || !Array.isArray(playlists) || playlists.length === 0) {
    return weeklySchedule;
  }

  // Process each playlist
  for (const playlist of playlists) {
    // Skip if playlist is invalid or missing schedule_items
    if (!playlist || !playlist.schedule_items) {
      continue;
    }

    // Ensure schedule_items is an array
    if (!Array.isArray(playlist.schedule_items)) {
      continue;
    }

    // Process each schedule item
    for (const scheduleItem of playlist.schedule_items as PlaylistScheduleItem[]) {
      // Skip if schedule item is invalid or missing days
      if (!scheduleItem || !scheduleItem.days) {
        continue;
      }

      // Ensure days is an array
      if (!Array.isArray(scheduleItem.days)) {
        continue;
      }

      // Create an entry for each scheduled day
      for (const dayNumber of scheduleItem.days) {
        // Validate day number (0-6)
        if (dayNumber < 0 || dayNumber > 6) {
          continue;
        }

        // Get the day name from the day number
        const dayName = DAY_NUMBER_TO_NAME[dayNumber];
        if (!dayName) {
          continue;
        }

        // Create schedule entry
        const entry: ScheduleEntry = {
          playlistId: playlist.id,
          playlistName: playlist.name,
          scheduleItemId: scheduleItem.id,
          start_time: scheduleItem.start_time,
          end_time: scheduleItem.end_time,
          dayNumber,
        };

        // Add entry to the appropriate day
        weeklySchedule[dayName].push(entry);
      }
    }
  }

  // Sort shows within each day by start_time (earliest to latest)
  for (const day of Object.keys(weeklySchedule) as Array<
    keyof WeeklySchedule
  >) {
    weeklySchedule[day].sort((a, b) => {
      // Compare start_time values
      if (a.start_time < b.start_time) return -1;
      if (a.start_time > b.start_time) return 1;
      return 0;
    });
  }

  return weeklySchedule;
}

/**
 * Helper function to format time in seconds to HH:MM format
 *
 * @param timeInSeconds - Time in seconds from midnight (e.g., 21600 = 6:00 AM)
 * @returns Formatted time string (e.g., "06:00")
 */
export function formatTimeFromSeconds(timeInSeconds: number): string {
  const hours = Math.floor(timeInSeconds / 3600);
  const minutes = Math.floor((timeInSeconds % 3600) / 60);
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
}

/**
 * Helper function to get a human-readable time range string
 *
 * @param start_time - Start time in seconds from midnight
 * @param end_time - End time in seconds from midnight
 * @returns Formatted time range (e.g., "06:00 - 09:00")
 */
export function formatTimeRange(start_time: number, end_time: number): string {
  return `${formatTimeFromSeconds(start_time)} - ${formatTimeFromSeconds(end_time)}`;
}
