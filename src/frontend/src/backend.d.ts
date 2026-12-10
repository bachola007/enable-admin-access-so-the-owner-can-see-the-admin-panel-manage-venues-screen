import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface TransformationOutput {
    status: bigint;
    body: Uint8Array;
    headers: Array<HttpHeader>;
}
export type Time = bigint;
export interface PushSubscription {
    status: string;
    endpoint: string;
    auth: string;
    createdAt: bigint;
    p256dh: string;
}
export interface Venue {
    id: string;
    latitude: string;
    event_calendar: string;
    venue_status: string;
    map_url: string;
    name: string;
    drink_discounts: string;
    ac_logo: string;
    amenities_string: string;
    is_family_friendly: boolean;
    ven_map_url: string;
    description: string;
    kitchen: string;
    amenities: Array<string>;
    website: string;
    approved: boolean;
    longitude: string;
    music_genre: string;
    address: Address;
    contact_info: string;
    dancing: string;
    weekly_events: string;
    date_submitted: bigint;
    rejected: boolean;
    highlight_quote: string;
    last_modified: bigint;
    rating: number;
    phone_number: string;
    cover_charge: string;
    hours_of_operation: string;
    venue_type: string;
    group_discount: string;
    submitted_by: string;
    coordinator: string;
}
export interface HttpRequestResult {
    status: bigint;
    body: Uint8Array;
    headers: Array<HttpHeader>;
}
export interface AuditEntry {
    action: string;
    timestamp: bigint;
    details: string;
    caller: string;
}
export interface HttpHeader {
    value: string;
    name: string;
}
export interface TrackInfo {
    id: string;
    albumArt?: string;
    title: string;
    artist: string;
}
export interface Result {
    hasMore: boolean;
    rows: Array<Array<Cell>>;
}
export interface Cell {
    value: Value;
    name: string;
}
export interface TransformationInput {
    context: Uint8Array;
    response: HttpRequestResult;
}
export interface LiveEvent {
    title: string;
    dance_floor: boolean;
    description: string;
    end_time: bigint;
    live_music: boolean;
    start_time: bigint;
    cover_charge: boolean;
    event_date: bigint;
}
export type Value = {
    __kind__: "int";
    int: bigint;
} | {
    __kind__: "nat";
    nat: bigint;
} | {
    __kind__: "float";
    float: number;
} | {
    __kind__: "bool";
    bool: boolean;
} | {
    __kind__: "null";
    null: null;
} | {
    __kind__: "text";
    text: string;
};
export interface UserProfile {
    name: string;
}
export interface Address {
    latitude: number;
    street: string;
    country: string;
    city: string;
    postal_code?: string;
    state: string;
    longitude: number;
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    approveVenue(venueId: string): Promise<void>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    checkIsAdmin(): Promise<boolean>;
    checkRadioStreamAvailability(): Promise<boolean>;
    execute(qJson: string): Promise<Result>;
    getAllPushSubscriptions(): Promise<Array<[Principal, PushSubscription]>>;
    getAllVenues(): Promise<Array<Venue>>;
    getApiDoc(): Promise<string>;
    getApprovedVenues(): Promise<Array<Venue>>;
    /**
     * / Admin-only query to retrieve the audit log of sensitive actions.
     */
    getAuditLog(): Promise<Array<AuditEntry>>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getCheckIntervalSeconds(): Promise<bigint>;
    getCurrentTrack(): Promise<TrackInfo | null>;
    getLiveEventsToday(latitude: number, longitude: number, radius: number): Promise<Array<LiveEvent>>;
    /**
     * / Returns the number of venue submissions made by the calling principal.
     */
    getMySubmissionCount(): Promise<bigint>;
    getPendingVenues(): Promise<Array<Venue>>;
    getPushEnabled(): Promise<boolean>;
    getPushSubscription(): Promise<PushSubscription | null>;
    getPushSubscriptionState(): Promise<boolean>;
    getRadioStreamUrl(): Promise<string>;
    getRequests(): Promise<Array<[Time, string]>>;
    getSchedule(): Promise<string>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    getVapidPublicKey(): Promise<string>;
    getVenueByCoordinates(lat: string, long: string): Promise<{
        message: string;
        venues: Array<Venue>;
    }>;
    getVenueByName(venueName: string): Promise<{
        message: string;
        venues: Array<Venue>;
    }>;
    getVenueInfoMessage(): Promise<string>;
    getVenueSubmissionCount(user: Principal): Promise<bigint>;
    getVenuesByLocationSorted(latitude: number, longitude: number, radius: number): Promise<Array<Venue>>;
    /**
     * / Immediate connectivity ping — returns true with zero computation.
     * / Called by the frontend on startup to verify backend reachability.
     */
    healthCheck(): Promise<boolean>;
    isCallerAdmin(): Promise<boolean>;
    rejectVenue(venueId: string): Promise<void>;
    removePushSubscription(): Promise<void>;
    removeVenue(venueId: string): Promise<void>;
    saveCallerUserProfile(profile: UserProfile): Promise<void>;
    saveRequest(requestText: string): Promise<void>;
    schema(): Promise<string>;
    sendTestPush(): Promise<void>;
    setPushEnabled(enabled: boolean): Promise<void>;
    storePushSubscription(endpoint: string, auth: string, p256dh: string): Promise<void>;
    submitVenue(venue: Venue): Promise<void>;
    transform(input: TransformationInput): Promise<TransformationOutput>;
    triggerTrackCheck(): Promise<void>;
    updateVenue(venueId: string, updatedVenue: Venue): Promise<void>;
}
