/**
 * useActor shim — wraps @caffeineai/core-infrastructure's useActor
 * with this app's createActor function from backend.ts.
 *
 * Defines the full BackendActor interface here because backend.d.ts is
 * auto-generated and may have an empty backendInterface when bindgen runs
 * before the backend packages are installed.
 */
import { useActor as _useActor } from "@caffeineai/core-infrastructure";
import { createActor } from "../backend";
import type { Venue } from "../types/Venue";

export interface BackendActor {
  // Stream
  getRadioStreamUrl(): Promise<string>;
  checkRadioStreamAvailability(): Promise<boolean>;
  getCheckIntervalSeconds(): Promise<number>;

  // Requests
  saveRequest(requestText: string): Promise<void>;
  getRequests(): Promise<[bigint, string][]>;

  // Push Subscriptions
  storePushSubscription(
    endpoint: string,
    auth: string,
    p256dh: string,
  ): Promise<void>;
  getPushSubscription(): Promise<
    | {
        endpoint: string;
        auth: string;
        p256dh: string;
      }
    | undefined
  >;
  getPushSubscriptionState(): Promise<boolean>;
  getAllPushSubscriptions(): Promise<
    [{ toText(): string }, { endpoint: string; auth: string; p256dh: string }][]
  >;

  // Admin
  isCallerAdmin(): Promise<boolean>;
  requestAdminRole(): Promise<void>;
  resetAndClaimAdmin(): Promise<void>;

  // Venues
  getVenuesByLocationSorted(
    latitude: number,
    longitude: number,
    radius: number,
  ): Promise<Venue[]>;
  getLiveEventsToday(
    latitude: number,
    longitude: number,
    radius: number,
  ): Promise<unknown[]>;
  getApprovedVenues(): Promise<Venue[]>;
  submitVenue(venue: Venue): Promise<void>;
  getAllVenues(): Promise<Venue[]>;
  getPendingVenues(): Promise<Venue[]>;
  approveVenue(venueId: string): Promise<void>;
  rejectVenue(venueId: string): Promise<void>;
  updateVenue(venueId: string, venue: Venue): Promise<void>;
  removeVenue(venueId: string): Promise<void>;
  getVenueInfoMessage(): Promise<string>;
  getVenueByCoordinates(
    lat: string,
    long: string,
  ): Promise<{ venues: Venue[]; message: string }>;
  getVenueByName(
    venueName: string,
  ): Promise<{ venues: Venue[]; message: string }>;

  // Audit log
  getAuditLog(): Promise<
    Array<{
      timestamp: bigint;
      action: string;
      caller: string;
      details: string;
    }>
  >;
  getMySubmissionCount(): Promise<bigint>;

  // Schedule
  getSchedule(): Promise<string>;

  // User profiles
  getCallerUserProfile(): Promise<{ name: string } | null>;
  saveCallerUserProfile(profile: { name: string }): Promise<void>;
  getUserProfile(user: { toText(): string }): Promise<{ name: string } | null>;

  // Health check
  healthCheck(): Promise<boolean | string | undefined>;

  // Authorization mixin methods (provided by MixinAuthorization)
  _initializeAccessControl?(): Promise<void>;
}

export function useActor(): {
  actor: BackendActor | null;
  isFetching: boolean;
} {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return _useActor<BackendActor>(createActor as any);
}
