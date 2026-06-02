import type { Show, ShowTimeState } from "@/types/schedule";

/**
 * Determine the time state of a show (past, live, or upcoming)
 */
export function getShowTimeState(
  show: Show,
  currentTime: Date = new Date(),
): ShowTimeState {
  if (currentTime >= show.startTime && currentTime < show.endTime) {
    return "live";
  }

  if (currentTime >= show.endTime) {
    return "past";
  }

  return "upcoming";
}

/**
 * Check if a show is currently live
 */
export function isShowLive(
  show: Show,
  currentTime: Date = new Date(),
): boolean {
  return getShowTimeState(show, currentTime) === "live";
}

/**
 * Check if a show is in the past
 */
export function isShowPast(
  show: Show,
  currentTime: Date = new Date(),
): boolean {
  return getShowTimeState(show, currentTime) === "past";
}

/**
 * Check if a show is upcoming
 */
export function isShowUpcoming(
  show: Show,
  currentTime: Date = new Date(),
): boolean {
  return getShowTimeState(show, currentTime) === "upcoming";
}
