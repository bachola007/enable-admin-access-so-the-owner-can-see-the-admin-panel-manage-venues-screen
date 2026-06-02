import { useEffect, useRef } from "react";
import type { Venue } from "../types/Venue";
import type { UserLocation } from "./useUserLocation";

const PROXIMITY_RADIUS_MILES = 25;
const CHECK_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes
const NOTIFICATION_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours

function haversineDistanceMiles(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 3958.8; // Earth radius in miles
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getVenueLat(venue: Venue): number | null {
  const lat = Number.parseFloat(venue.latitude ?? "");
  return Number.isFinite(lat) ? lat : null;
}

function getVenueLon(venue: Venue): number | null {
  const lon = Number.parseFloat(venue.longitude ?? "");
  return Number.isFinite(lon) ? lon : null;
}

function checkAndNotifyVenues(
  userLocation: UserLocation,
  venues: Venue[],
  notificationPermission: NotificationPermission,
): void {
  if (!venues.length) return;

  const now = Date.now();

  for (const venue of venues) {
    const venueLat = getVenueLat(venue);
    const venueLon = getVenueLon(venue);

    if (venueLat === null || venueLon === null) continue;

    const distanceMiles = haversineDistanceMiles(
      userLocation.latitude,
      userLocation.longitude,
      venueLat,
      venueLon,
    );

    if (distanceMiles > PROXIMITY_RADIUS_MILES) continue;

    // Check cooldown via localStorage
    const storageKey = `venue-notif-${venue.id}`;
    const lastNotifiedStr = localStorage.getItem(storageKey);
    const lastNotified = lastNotifiedStr
      ? Number.parseInt(lastNotifiedStr, 10)
      : 0;

    if (now - lastNotified < NOTIFICATION_COOLDOWN_MS) continue;

    // Store timestamp before firing
    localStorage.setItem(storageKey, String(now));

    // Fire browser push notification if permission granted
    if (notificationPermission === "granted" && "Notification" in window) {
      try {
        new Notification("Rhumba Near You!", {
          body: `${venue.name} is within 25 miles of you!`,
          icon: "/favicon.ico",
        });
      } catch (err) {
        console.warn("[VenueProximity] Failed to show notification:", err);
      }
    }

    // Dispatch custom DOM event so the app can show an in-app toast
    const event = new CustomEvent("venue-nearby", {
      detail: { venueName: venue.name },
    });
    window.dispatchEvent(event);
  }
}

export function useVenueProximityNotifications(
  userLocation: UserLocation | null,
  nearbyVenues: Venue[],
  notificationPermission: NotificationPermission,
): void {
  // Keep latest values in refs to avoid stale closures in interval
  const locationRef = useRef(userLocation);
  const venuesRef = useRef(nearbyVenues);
  const permissionRef = useRef(notificationPermission);

  useEffect(() => {
    locationRef.current = userLocation;
  }, [userLocation]);

  useEffect(() => {
    venuesRef.current = nearbyVenues;
  }, [nearbyVenues]);

  useEffect(() => {
    permissionRef.current = notificationPermission;
  }, [notificationPermission]);

  useEffect(() => {
    if (!userLocation) return;

    // Run immediately when location first becomes available
    checkAndNotifyVenues(
      userLocation,
      venuesRef.current,
      permissionRef.current,
    );

    // Then check every 30 minutes
    const intervalId = setInterval(() => {
      if (!locationRef.current) return;
      checkAndNotifyVenues(
        locationRef.current,
        venuesRef.current,
        permissionRef.current,
      );
    }, CHECK_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [userLocation]); // Only re-run when location transitions from null → value
}
