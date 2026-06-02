/**
 * Get the user's device timezone
 */
export function getUserTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Convert seconds from midnight in station timezone to local Date object
 * Station timezone is assumed to be East Africa Time (EAT / Africa/Nairobi)
 */
export function convertStationTimeToLocal(
  seconds: number,
  dayNumber: number,
): Date {
  const _STATION_TIMEZONE = "Africa/Nairobi"; // EAT (UTC+3)

  // Get current date in user's timezone
  const now = new Date();
  const currentDay = now.getDay();

  // Calculate days until target day
  let daysUntil = dayNumber - currentDay;
  if (daysUntil < 0) {
    daysUntil += 7;
  }

  // Create a date for the target day at midnight in station timezone
  const targetDate = new Date(now);
  targetDate.setDate(now.getDate() + daysUntil);

  // Format as ISO date string (YYYY-MM-DD)
  const dateStr = targetDate.toISOString().split("T")[0];

  // Calculate hours and minutes from seconds
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  // Create time string in HH:MM:SS format
  const timeStr = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  // Combine date and time in station timezone
  const stationDateTimeStr = `${dateStr}T${timeStr}`;

  // Parse as if it's in the station timezone and convert to local
  // Note: This creates a Date object that represents the correct moment in time
  // The Date will display in the user's local timezone automatically
  try {
    // Use Intl.DateTimeFormat to parse the time in station timezone
    const stationDate = new Date(`${stationDateTimeStr}+03:00`); // EAT is UTC+3
    return stationDate;
  } catch (error) {
    console.warn(
      "[timezoneConverter] Error converting timezone, using fallback:",
      error,
    );
    // Fallback: treat as local time
    const fallbackDate = new Date(targetDate);
    fallbackDate.setHours(hours, minutes, secs, 0);
    return fallbackDate;
  }
}

/**
 * Format time in user's local timezone
 */
export function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * Format date in user's local timezone
 */
export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Format date and time in user's local timezone
 */
export function formatDateTime(date: Date): string {
  return date.toLocaleString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/**
 * Get timezone abbreviation for display
 */
export function getTimezoneAbbreviation(): string {
  const date = new Date();
  const timeZoneString = date.toLocaleTimeString("en-US", {
    timeZoneName: "short",
  });
  const match = timeZoneString.match(/\b[A-Z]{3,4}\b/);
  return match ? match[0] : "";
}
