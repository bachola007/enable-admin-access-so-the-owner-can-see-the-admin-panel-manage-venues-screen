import type { Identity } from "@icp-sdk/core/agent";
import { useMemo } from "react";
import { ExternalBlob, createActor } from "../backend";
import type {
  AuditEntry,
  LiveEvent,
  PushSubscription,
  TrackInfo,
  UserProfile,
  Venue,
} from "../backend";
import { getBackendCanisterId, getBackendHost } from "../lib/canisterId";

/**
 * useActor — creates a backend actor with reliable canister ID resolution.
 *
 * When an `identity` is provided (the logged-in Internet Identity), the actor
 * is created with that identity so `checkIsAdmin()` and admin operations run
 * as the caller. When no identity is provided, an anonymous actor is created.
 *
 * The canister ID always resolves to a valid value via `getBackendCanisterId()`
 * (which falls back to the production canister ID when env.json is stale), so
 * the actor is always created and backend calls reach the canister.
 */

export type { Venue };

export interface BackendActor {
  // Stream
  getRadioStreamUrl(): Promise<string>;
  checkRadioStreamAvailability(): Promise<boolean>;
  getCheckIntervalSeconds(): Promise<bigint>;

  // Requests
  saveRequest(requestText: string): Promise<void>;
  getRequests(): Promise<Array<[bigint, string]>>;

  // Push Subscriptions
  storePushSubscription(
    endpoint: string,
    auth: string,
    p256dh: string,
  ): Promise<void>;
  getPushSubscription(): Promise<PushSubscription | null>;
  getPushSubscriptionState(): Promise<boolean>;
  getAllPushSubscriptions(): Promise<
    Array<[{ toText(): string }, PushSubscription]>
  >;

  // Push / track notifications (server-side detection & delivery)
  getVapidPublicKey(): Promise<string>;
  getCurrentTrack(): Promise<TrackInfo | null>;
  getPushEnabled(): Promise<boolean>;
  setPushEnabled(enabled: boolean): Promise<void>;
  removePushSubscription(): Promise<void>;
  sendTestPush(): Promise<void>;
  triggerTrackCheck(): Promise<void>;
  getApiDoc(): Promise<string>;

  // Admin
  checkIsAdmin(): Promise<boolean>;

  getVenuesByLocationSorted(
    latitude: number,
    longitude: number,
    radius: number,
  ): Promise<Array<Venue>>;
  getLiveEventsToday(
    latitude: number,
    longitude: number,
    radius: number,
  ): Promise<Array<LiveEvent>>;
  getApprovedVenues(): Promise<Array<Venue>>;
  submitVenue(venue: Venue): Promise<void>;
  getAllVenues(): Promise<Array<Venue>>;
  getPendingVenues(): Promise<Array<Venue>>;
  approveVenue(venueId: string): Promise<void>;
  rejectVenue(venueId: string): Promise<void>;
  updateVenue(venueId: string, updatedVenue: Venue): Promise<void>;
  removeVenue(venueId: string): Promise<void>;
  getVenueInfoMessage(): Promise<string>;
  getVenueByCoordinates(
    lat: string,
    long: string,
  ): Promise<{ message: string; venues: Array<Venue> }>;
  getVenueByName(
    venueName: string,
  ): Promise<{ message: string; venues: Array<Venue> }>;

  // Audit log
  getAuditLog(): Promise<Array<AuditEntry>>;
  getMySubmissionCount(): Promise<bigint>;

  // Schedule
  getSchedule(): Promise<string>;

  // User profiles
  getCallerUserProfile(): Promise<UserProfile | null>;
  saveCallerUserProfile(profile: UserProfile): Promise<void>;
  getUserProfile(user: { toText(): string }): Promise<UserProfile | null>;

  // Health check
  healthCheck(): Promise<boolean>;
}

/** Noop upload/download stubs — this app does not use object storage. */
const noopUpload = async (
  _file: import("../backend").ExternalBlob,
): Promise<Uint8Array> => new Uint8Array();

const noopDownload = async (_bytes: Uint8Array): Promise<ExternalBlob> =>
  ExternalBlob.fromBytes(new Uint8Array());

const canisterId = getBackendCanisterId();
const backendHost = getBackendHost();

/**
 * A memoized backend actor instance — recreated only when the identity changes.
 *
 * Pass the logged-in `identity` to create an authenticated actor (used for
 * `checkIsAdmin()` and admin operations). Omit it for an anonymous actor.
 */
export function useActor(identity?: Identity): {
  actor: BackendActor | null;
  isFetching: boolean;
} {
  const actor = useMemo(() => {
    try {
      return createActor(
        canisterId,
        noopUpload,
        noopDownload,
        identity
          ? { agentOptions: { identity, host: backendHost } }
          : { agentOptions: { host: backendHost } },
      ) as unknown as BackendActor;
    } catch {
      return null;
    }
  }, [identity]);

  return { actor, isFetching: false };
}
