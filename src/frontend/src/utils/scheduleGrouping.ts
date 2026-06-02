import type { GroupedShows, Show } from "@/types/schedule";

const DAY_ORDER = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/**
 * Group shows by day of the week
 */
export function groupShowsByDay(shows: Show[]): GroupedShows {
  console.log("=== [groupShowsByDay] START GROUPING ===");
  console.log("[groupShowsByDay] Input shows count:", shows.length);
  console.log(
    "[groupShowsByDay] Input shows sample:",
    shows.slice(0, 3).map((s) => ({
      id: s.id,
      title: s.title,
      day: s.day,
      time: s.time,
    })),
  );

  const grouped: GroupedShows = {};

  // Initialize all days with empty arrays
  for (const day of DAY_ORDER) {
    grouped[day] = [];
  }

  // Group shows by day
  for (const [index, show] of shows.entries()) {
    if (!show.day) {
      console.warn(
        `[groupShowsByDay] Show ${index} has no day property:`,
        show,
      );
      continue;
    }

    if (!grouped[show.day]) {
      console.warn(
        `[groupShowsByDay] Unknown day "${show.day}" for show:`,
        show,
      );
      grouped[show.day] = [];
    }

    grouped[show.day].push(show);
  }

  // Sort shows within each day by start time
  for (const day of Object.keys(grouped)) {
    grouped[day].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  }

  const groupingSummary = Object.entries(grouped).map(([day, dayShows]) => ({
    day,
    count: dayShows.length,
    shows: dayShows.map((s) => s.title),
  }));

  console.log("[groupShowsByDay] Grouping summary:", groupingSummary);
  console.log(
    "[groupShowsByDay] Total days with shows:",
    Object.values(grouped).filter((arr) => arr.length > 0).length,
  );
  console.log("=== [groupShowsByDay] GROUPING COMPLETE ===");

  return grouped;
}

/**
 * Get the current day of the week
 */
export function getCurrentDay(): string {
  const dayIndex = new Date().getDay();
  const currentDay = DAY_ORDER[dayIndex];
  console.log(
    "[getCurrentDay] Current day:",
    currentDay,
    `(index: ${dayIndex})`,
  );
  return currentDay;
}

/**
 * Get the day order starting from today
 */
export function getDayOrder(): string[] {
  const today = new Date().getDay();
  const order = [...DAY_ORDER.slice(today), ...DAY_ORDER.slice(0, today)];
  console.log("[getDayOrder] Day order starting from today:", order);
  return order;
}

/**
 * Find the currently airing show
 */
export function findCurrentShow(shows: Show[]): Show | null {
  console.log(
    "[findCurrentShow] Searching for current show among",
    shows.length,
    "shows",
  );
  const now = new Date();
  console.log("[findCurrentShow] Current time:", now.toISOString());

  const currentShow = shows.find((show) => {
    const isLive = now >= show.startTime && now <= show.endTime;
    if (isLive) {
      console.log("[findCurrentShow] Found live show:", {
        title: show.title,
        day: show.day,
        time: show.time,
        startTime: show.startTime.toISOString(),
        endTime: show.endTime.toISOString(),
      });
    }
    return isLive;
  });

  if (!currentShow) {
    console.log("[findCurrentShow] No currently live show found");
  }

  return currentShow || null;
}
