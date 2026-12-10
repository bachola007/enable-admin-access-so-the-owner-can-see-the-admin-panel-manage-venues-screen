// Behavioral API documentation for the Mawalking Radio backend.
// Exposes a single static `getApiDoc` query returning Markdown authored from
// the current backend source. It reads no state and takes no parameters.
mixin () {
  public query func getApiDoc() : async Text {
    "# Mawalking Radio Backend API\n" #
    "\n" #
    "This document describes the public Candid interface of the Mawalking Radio backend canister, " #
    "including its purpose, authentication and authorization model, units and encodings, lifecycle and " #
    "polling rules, mutation retry safety, and non-obvious integration gotchas.\n" #
    "\n" #
    "## Purpose\n" #
    "\n" #
    "The backend powers the Mawalking Radio app: it serves the live radio stream URL and schedule, " #
    "manages a curated venue and live-event directory, stores user profiles and song requests, keeps an " #
    "audit log of sensitive actions, and runs a server-side track-change detection + Web Push notification " #
    "system that notifies subscribed users whenever the currently playing track changes.\n" #
    "\n" #
    "## Authentication and Identity\n" #
    "\n" #
    "The app's frontend signs users in with Internet Identity and pins an Internet Identity derivation " #
    "origin, published at `/.well-known/ii-derivation-origin` when available. An agent already holding the " #
    "user's Internet Identity authorization derives the correct per-app principal against that origin, for " #
    "example `icp identity link web <name> --app <host>`. Such a delegation acts with the user's full " #
    "authority in this app until it expires.\n" #
    "\n" #
    "Registration happens only when a caller signs in through the app's own frontend. A principal that " #
    "never did so is unregistered even when it belongs to the app's owner, and a signed-in caller derived " #
    "against a different origin is a different principal than the one the frontend registered. A direct API " #
    "caller must therefore register before any role-guarded call (guarded queries included) by calling " #
    "`_initializeAccessControl()` once as a signed-in caller. The first initializer receives the `#admin` " #
    "role; every subsequent caller receives `#user`. Anonymous callers are ignored by initialization.\n" #
    "\n" #
    "Role-guarded endpoints behave as follows for unregistered or anonymous callers:\n" #
    "\n" #
    "- `getCallerUserRole()` returns `#guest` for an anonymous caller, the caller's role for a registered " #
    "caller, and traps with `\"User is not registered\"` for a signed-in but unregistered caller.\n" #
    "- `isCallerAdmin()` delegates to the access-control role check, so it likewise traps with " #
    "`\"User is not registered\"` for a signed-in but unregistered caller.\n" #
    "- `assignCallerUserRole(user, role)` is admin-only and traps with " #
    "`\"Unauthorized: Only admins can assign user roles\"` for non-admins.\n" #
    "\n" #
    "Most application endpoints do not use the role system for admin gating. Instead they compare the " #
    "caller against a hardcoded admin principal (`ADMIN_PRINCIPAL`). `checkIsAdmin()` performs this direct " #
    "comparison and returns `false` for any other caller without trapping, so it is the safe way for the " #
    "frontend to gate admin UI. Endpoints that require the hardcoded admin principal trap with " #
    "`\"Unauthorized: Only admins can ...\"` for everyone else.\n" #
    "\n" #
    "## Units and Encodings\n" #
    "\n" #
    "- Timestamps are nanoseconds since the Unix epoch (`Time.now()`), an `Int`. This applies to " #
    "`createdAt` on push subscriptions, `date_submitted` / `last_modified` on venues, `event_date` / " #
    "`start_time` / `end_time` on live events, the `timestamp` field of audit entries, and the first " #
    "element of each `requests` tuple.\n" #
    "- `requests` is a list of `(Time, Text)` tuples where `Time` is `Int` nanoseconds.\n" #
    "- The VAPID public key is returned base64url-encoded (RFC 4648 §5, no padding).\n" #
    "- A push subscription's `endpoint`, `auth`, and `p256dh` are the raw `Text` values from the browser's " #
    "`PushSubscription` (the `auth` and `p256dh` are base64url-encoded keys).\n" #
    "- `status` on a push subscription is a `Text` lifecycle marker (`\"active\"` | `\"inactive\"` | " #
    "`\"expired\"`).\n" #
    "- Venue coordinates are `Float` degrees; `latitude` / `longitude` string fields on venues are " #
    "display/legacy values.\n" #
    "\n" #
    "## Public Methods\n" #
    "\n" #
    "### Radio stream and schedule\n" #
    "\n" #
    "- `getRadioStreamUrl() : async Text` — returns the configured live stream URL.\n" #
    "- `checkRadioStreamAvailability() : async Bool` — performs an HTTP GET on the stream URL and returns " #
    "whether the response body is non-empty.\n" #
    "- `getSchedule() : async Text` — fetches the AzuraCast schedule JSON from " #
    "`https://www.mawalkingradio.app/api/station/mawalking_radio/schedule` and returns it as raw text " #
    "(`\"[]\"` when the response is too short).\n" #
    "- `getCheckIntervalSeconds() : async Nat` — returns the configured stream-check interval.\n" #
    "\n" #
    "### Requests\n" #
    "\n" #
    "- `saveRequest(requestText : Text) : async ()` — signed-in callers append a song request. Anonymous " #
    "callers trap with `\"Unauthorized: Must be logged in to save requests\"`.\n" #
    "- `getRequests() : async [(Int, Text)]` — admin-only; returns all requests. Non-admins trap with " #
    "`\"Unauthorized: Only admins can view all requests\"`.\n" #
    "\n" #
    "### User profiles\n" #
    "\n" #
    "- `getCallerUserProfile() : async ?UserProfile` — returns the caller's profile, or `null` if none.\n" #
    "- `getUserProfile(user : Principal) : async ?UserProfile` — returns a profile; callers may only view " #
    "their own unless they are the hardcoded admin. Otherwise traps with " #
    "`\"Unauthorized: Can only view your own profile\"`.\n" #
    "- `saveCallerUserProfile(profile : UserProfile) : async ()` — signed-in callers save their profile. " #
    "Anonymous callers trap with `\"Unauthorized: Must be logged in to save profile\"`.\n" #
    "\n" #
    "### Venues and live events\n" #
    "\n" #
    "- `getApprovedVenues() : async [Venue]` — returns all approved venues.\n" #
    "- `getVenuesByLocationSorted(lat, lon, radius) : async [Venue]` — approved venues within `radius` " #
    "kilometres of a point, sorted by distance.\n" #
    "- `getLiveEventsToday(lat, lon, radius) : async [LiveEvent]` — live events at approved venues within " #
    "radius whose `event_date` falls on the current UTC day.\n" #
    "- `getVenueByCoordinates(lat : Text, long : Text)` / `getVenueByName(name : Text)` — approved-venue " #
    "lookups returning a `{ venues : [Venue]; message : Text }` record.\n" #
    "- `getVenueInfoMessage() : async Text` — a static welcome/info message.\n" #
    "- `submitVenue(venue : Venue) : async ()` — signed-in callers submit a venue (rate-limited to 5 per " #
    "principal). Anonymous callers trap with `\"Unauthorized: Must be logged in to submit venues\"`. The " #
    "venue is stored with `venue_status = \"pending\"` and `submitted_by` forced to the verified caller. " #
    "Validation traps on oversized or malformed fields.\n" #
    "- `getAllVenues()`, `getPendingVenues()` — admin-only; trap with " #
    "`\"Unauthorized: Only admins can view all venues\"` / `\"...view pending venues\"` for non-admins.\n" #
    "- `approveVenue(id)`, `rejectVenue(id)`, `updateVenue(id, venue)`, `removeVenue(id)` — admin-only; " #
    "trap with `\"Unauthorized: Only admins can approve/reject/update/remove venues\"` for non-admins, and " #
    "with `\"Venue not found\"` when the id is absent.\n" #
    "- `getMySubmissionCount() : async Nat` — the caller's venue submission count.\n" #
    "- `getVenueSubmissionCount(user : Principal) : async Nat` — a given principal's submission count.\n" #
    "\n" #
    "### Audit log\n" #
    "\n" #
    "- `getAuditLog() : async [AuditEntry]` — admin-only; returns the audit log (capped at 1000 entries). " #
    "Non-admins trap with `\"Unauthorized: Only admins can view the audit log\"`.\n" #
    "\n" #
    "### Health\n" #
    "\n" #
    "- `healthCheck() : async Bool` — always returns `true`; a zero-computation connectivity ping.\n" #
    "- `checkIsAdmin() : async Bool` — returns whether the caller equals the hardcoded admin principal. " #
    "Does not trap for unregistered callers.\n" #
    "\n" #
    "### Push notifications\n" #
    "\n" #
    "- `getVapidPublicKey() : async Text` — returns the public VAPID key (base64url). The corresponding " #
    "private key never leaves the server; it is held by the Internet Computer management canister and " #
    "used only for signing.\n" #
    "- `getCurrentTrack() : async ?TrackInfo` — returns the last successfully processed track, or `null` " #
    "before the first successful poll. `TrackInfo` is `{ id : Text; artist : Text; title : Text; " #
    "albumArt : ?Text }`.\n" #
    "- `getPushEnabled() : async Bool` — whether server-side push delivery is currently enabled.\n" #
    "- `setPushEnabled(enabled : Bool) : async ()` — signed-in callers toggle push delivery. Anonymous " #
    "callers trap with `\"Unauthorized: Must be logged in to toggle notifications\"`.\n" #
    "- `sendTestPush() : async ()` — admin-only; delivers a wake-up push to every active subscription. " #
    "Non-admins trap with `\"Unauthorized: Only admins can send test pushes\"`.\n" #
    "- `triggerTrackCheck() : async ()` — admin-only; runs one track-poll cycle immediately. Non-admins " #
    "trap with `\"Unauthorized: Only admins can trigger track checks\"`.\n" #
    "- `storePushSubscription(endpoint, auth, p256dh) : async ()` — signed-in callers store (or overwrite) " #
    "their push subscription. Anonymous callers trap with " #
    "`\"Unauthorized: Must be logged in to store push subscriptions\"`.\n" #
    "- `getPushSubscription() : async ?PushSubscription` — returns the caller's subscription, or `null` " #
    "for anonymous callers.\n" #
    "- `getPushSubscriptionState() : async Bool` — whether the caller has a stored subscription; `false` " #
    "for anonymous callers.\n" #
    "- `removePushSubscription() : async ()` — signed-in callers remove their own subscription from the " #
    "backend, disabling track notifications for that caller. Anonymous callers trap with " #
    "`\"Unauthorized: Must be logged in to disable notifications\"`. Once removed, the caller's " #
    "subscription no longer exists and never receives pushes.\n" #
    "- `getAllPushSubscriptions() : async [(Principal, PushSubscription)]` — admin-only; returns raw " #
    "principal-to-subscription mappings. Non-admins trap with " #
    "`\"Unauthorized: Only admins can view all push subscriptions\"`. Endpoint URLs are sensitive; do not " #
    "expose this data outside admin workflows.\n" #
    "\n" #
    "### Authorization and OQL\n" #
    "\n" #
    "- `_initializeAccessControl() : async ()` — registers the caller (first caller becomes `#admin`, " #
    "subsequent callers `#user`).\n" #
    "- `getCallerUserRole() : async UserRole` — the caller's role (`#guest` for anonymous).\n" #
    "- `isCallerAdmin() : async Bool` — role-based admin check (traps for unregistered signed-in callers).\n" #
    "- `assignCallerUserRole(user, role) : async ()` — admin-only role assignment.\n" #
    "- `schema()` / `execute()` — OQL query endpoints exposing the `venue`, `liveEvent`, `userProfile`, and " #
    "`pushSubscription` entities for the Caffeine Data Intelligence agent (controller-only access).\n" #
    "- `transform(input) : async TransformationOutput` — the HTTP outcall transformation callback used by " #
    "the canister's own outcalls.\n" #
    "\n" #
    "## Lifecycle and Polling\n" #
    "\n" #
    "Server-side track detection runs on a recurring timer that polls the AzuraCast now-playing endpoint " #
    "every `trackPollIntervalSeconds`. Each cycle fetches the now-playing JSON, parses the current song, " #
    "and compares its stable identifier (song `id`, or `artist - title` when the id is empty) against the " #
    "last-processed track. When the track changed and push delivery is enabled, a wake-up push is sent to " #
    "every active subscription. The same track never triggers a second notification. `getCurrentTrack()` " #
    "reports the last successfully processed track; it is `null` until the first successful poll.\n" #
    "\n" #
    "Push delivery is best-effort. The push payload is a minimal wake-up signal " #
    "(`{\"trackId\":\"...\"}`); the service worker fetches full track content from the backend on receipt. " #
    "The VAPID JWT is signed with ES256 via the management canister's `sign_with_ecdsa`. The `mo:ic` " #
    "`EcdsaCurve` only supports `secp256k1`, so VAPID ES256 signing may be rejected by the push service; " #
    "delivery is therefore not guaranteed.\n" #
    "\n" #
    "## Mutation Retry Safety\n" #
    "\n" #
    "- `storePushSubscription` is idempotent per principal: calling it again overwrites the caller's " #
    "subscription rather than duplicating it.\n" #
    "- `removePushSubscription` is idempotent: removing a subscription that is already absent is a no-op.\n" #
    "- `setPushEnabled` is idempotent.\n" #
    "- `submitVenue` is rate-limited to 5 submissions per principal; exceeding the limit traps with " #
    "`\"Submission limit reached.\"`.\n" #
    "- Venue `approveVenue` / `rejectVenue` / `updateVenue` / `removeVenue` trap with `\"Venue not found\"` " #
    "when the id is absent; otherwise they overwrite or remove the venue record.\n" #
    "- `sendTestPush` and `triggerTrackCheck` are safe to call repeatedly; they do not create duplicate " #
    "state.\n" #
    "\n" #
    "## Errors and Gotchas\n" #
    "\n" #
    "- Authorization failures use `Runtime.trap`, which rejects the call with the quoted message; the " #
    "frontend should surface these as errors rather than treating them as data.\n" #
    "- `isCallerAdmin()` traps for a signed-in but unregistered caller; use `checkIsAdmin()` for admin " #
    "gating that must not trap.\n" #
    "- Push subscriptions reported permanently invalid by the push service (HTTP 404/410) are removed " #
    "automatically. Transient failures (HTTP 429 / 5xx) are ignored and retried on the next track change.\n" #
    "- The VAPID private key is never exposed; only the public key is returned by `getVapidPublicKey()`.\n" #
    "- The `json` mops package is intentionally not used for parsing; the AzuraCast now-playing response is " #
    "parsed with hand-rolled field extraction.\n" #
    "- `getSchedule()` returns raw JSON text; callers must parse it themselves.\n" #
    "- Anonymous callers receive `null` / `false` from `getPushSubscription` / `getPushSubscriptionState` " #
    "rather than trapping.\n"
  };
};
