import List "mo:core/List";
import Time "mo:core/Time";
import Map "mo:core/Map";
import Text "mo:core/Text";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Float "mo:core/Float";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Int "mo:core/Int";
import AccessControl "mo:caffeineai-authorization/access-control";
import MixinAuthorization "mo:caffeineai-authorization/MixinAuthorization";
import EmailClient "mo:caffeineai-email/emailClient";
import OQL "mo:caffeineai-oql";
import Expose "mo:caffeineai-oql/Expose";
import MapEntity "mo:caffeineai-oql/MapEntity";
import Entity "mo:caffeineai-oql/Entity";
import TextValue "mo:caffeineai-oql/TextValue";
import FloatValue "mo:caffeineai-oql/FloatValue";
import BoolValue "mo:caffeineai-oql/BoolValue";
import IntValue "mo:caffeineai-oql/IntValue";
import RecordValue "mo:caffeineai-oql/RecordValue";
import Char "mo:core/Char";
import Common "types/common";
import PushTypes "types/push";
import PushApi "mixins/push-api";
import ApiDocMixin "mixins/api-doc";


actor {
  // Initialize the access control system
  let accessControlState : AccessControl.AccessControlState;

  // v176-fix: No actor-level isCallerAdmin/getCallerUserRole/assignCallerUserRole — provided exclusively by MixinAuthorization
  include MixinAuthorization(accessControlState);

  // Hardcoded admin principal — only this identity has admin access.
  // MixinAuthorization calls _isAdmin to decide who is admin.
  // Do NOT add a public isCallerAdmin here — the mixin provides it.
  private let ADMIN_PRINCIPAL : Principal;

  // MixinAuthorization delegates to this function to determine admin status.
  private func _isAdmin(caller : Principal) : Bool {
    Principal.equal(caller, ADMIN_PRINCIPAL);
  };

  // checkIsAdmin: NEW public query with a DIFFERENT name to avoid M0051 conflict with
  // MixinAuthorization's isCallerAdmin. Uses direct principal comparison against
  // ADMIN_PRINCIPAL — bypasses AccessControl.isAdmin which traps for unregistered callers.
  // The frontend must call checkIsAdmin() for admin gating, NOT isCallerAdmin().
  public query ({ caller }) func checkIsAdmin() : async Bool {
    Principal.equal(caller, ADMIN_PRINCIPAL);
  };

  // User Profile System
  public type UserProfile = { name : Text };

  let userProfiles : Map.Map<Principal, UserProfile>;

  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    userProfiles.get(caller);
  };

  public query ({ caller }) func getUserProfile(user : Principal) : async ?UserProfile {
    if (caller != user and not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Can only view your own profile");
    };
    userProfiles.get(user);
  };

  public shared ({ caller }) func saveCallerUserProfile(profile : UserProfile) : async () {
    if (caller.isAnonymous()) {
      Runtime.trap("Unauthorized: Must be logged in to save profile");
    };
    userProfiles.add(caller, profile);
  };

  // Push Notification System

  type PushSubscription = Common.PushSubscription;

  let radioStreamUrl : Text;
  let checkIntervalSeconds : Nat;
  let requests : List.List<(Time.Time, Text)>;

  // Store subscription details mapped by Principal
  let pushSubscriptions : Map.Map<Principal, PushSubscription>;

  // Server-side push notification system state (track detection + delivery)
  let pushState : PushTypes.PushState;
  // Public VAPID key, cached lazily from the management canister's ECDSA key.
  let vapidPublicKey : { var value : Text };
  let nowPlayingUrl : Text;
  let trackPollIntervalSeconds : Nat;

  public query func transform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

  include PushApi(pushState, pushSubscriptions, vapidPublicKey, nowPlayingUrl, trackPollIntervalSeconds, _isAdmin, transform);

  // Schedule the recurring server-side track-poll timer once at startup. The
  // `system` capability is only available in a system method, so the heartbeat
  // registers the timer on its first tick; the transient flag resets on every
  // (re)start so the timer is re-registered after each upgrade.
  transient var trackPollScheduled = false;

  system func heartbeat() : async () {
    if (not trackPollScheduled) {
      trackPollScheduled := true;
      await scheduleTrackPoll();
    };
  };

  include ApiDocMixin();

  public query func getRadioStreamUrl() : async Text {
    radioStreamUrl;
  };

  public shared func checkRadioStreamAvailability() : async Bool {
    let response = await OutCall.httpGetRequest(radioStreamUrl, [], transform);
    response.size() > 0;
  };

  public shared ({ caller }) func saveRequest(requestText : Text) : async () {
    if (caller.isAnonymous()) {
      Runtime.trap("Unauthorized: Must be logged in to save requests");
    };
    let timestamp = Time.now();
    requests.add((timestamp, requestText));
  };

  public query ({ caller }) func getRequests() : async [(Time.Time, Text)] {
    if (not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can view all requests");
    };
    requests.toArray();
  };

  public query func getCheckIntervalSeconds() : async Nat {
    checkIntervalSeconds;
  };

  public shared ({ caller }) func storePushSubscription(endpoint : Text, auth : Text, p256dh : Text) : async () {
    if (caller.isAnonymous()) {
      Runtime.trap("Unauthorized: Must be logged in to store push subscriptions");
    };
    let subscription : PushSubscription = {
      endpoint;
      auth;
      p256dh;
      status = "active";
      createdAt = Time.now();
    };
    pushSubscriptions.add(caller, subscription);
  };

  public query ({ caller }) func getPushSubscription() : async ?PushSubscription {
    if (caller.isAnonymous()) { return null };
    pushSubscriptions.get(caller);
  };

  public query ({ caller }) func getPushSubscriptionState() : async Bool {
    if (caller.isAnonymous()) { return false };
    pushSubscriptions.containsKey(caller);
  };

  // PRIVACY NOTE: This method is admin-only and returns raw principal-to-endpoint mappings.
  // Access is already gated by the admin check below. Endpoint URLs are sensitive — do not
  // expose this data outside of admin workflows.
  public query ({ caller }) func getAllPushSubscriptions() : async [(Principal, PushSubscription)] {
    if (not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can view all push subscriptions");
    };
    pushSubscriptions.toArray();
  };

  //---------------- Venue Backend Logic -------------------
  public type Address = {
    street : Text;
    city : Text;
    state : Text;
    country : Text;
    postal_code : ?Text;
    latitude : Float;
    longitude : Float;
  };

  public type VenueStatus = {
    #pending;
    #approved;
    #rejected;
  };

  public type LiveEvent = {
    title : Text;
    event_date : Int;
    start_time : Int;
    end_time : Int;
    description : Text;
    live_music : Bool;
    dance_floor : Bool;
    cover_charge : Bool;
  };

  public type Venue = {
    id : Text;
    name : Text;
    description : Text;
    address : Address;
    contact_info : Text;
    music_genre : Text;
    is_family_friendly : Bool;
    rating : Float;
    hours_of_operation : Text;
    amenities : [Text];
    website : Text;
    submitted_by : Text;
    date_submitted : Int;
    last_modified : Int;
    coordinator : Text;
    venue_type : Text;
    venue_status : Text;
    amenities_string : Text;
    approved : Bool;
    rejected : Bool;
    latitude : Text;
    longitude : Text;
    ac_logo : Text;
    map_url : Text;
    ven_map_url : Text;
    phone_number : Text;
    dancing : Text;
    weekly_events : Text;
    cover_charge : Text;
    group_discount : Text;
    highlight_quote : Text;
    event_calendar : Text;
    drink_discounts : Text;
    kitchen : Text;
  };

  public type WeeklyHours = {
    Monday : Text;
    Tuesday : Text;
    Wednesday : Text;
    Thursday : Text;
    Friday : Text;
    Saturday : Text;
    Sunday : Text;
  };

  public type OperationHoursResponse = {
    id : Text;
    hours_of_operation : WeeklyHours;
    holiday_hours : WeeklyHours;
    operation_hours_message : Text;
  };

  public type CapabilityResponse = {
    capabilities : {
      family_friendly : Text;
      live_music : Text;
      dance_floor : Text;
    };
    capabilities_message : Text;
  };

  public type VenueMapUrlResponse = {
    map_url : Text;
    venue_map_url : Text;
    ac_logo : Text;
    phone_number : Text;
    dancing : Text;
    weekly_events : Text;
    cover_charge : Text;
    group_discount : Text;
    highlight_quote : Text;
    event_calendar : Text;
    drink_discounts : Text;
    kitchen : Text;
  };

  let venues : Map.Map<Text, Venue>;
  let liveEvents : Map.Map<Text, LiveEvent>;
  let danceHalls : Map.Map<Text, Venue>;
  ignore danceHalls; // retained for stable state compatibility

  // Venue submission rate-limiting: tracks number of venues submitted per principal
  let venueSubmissionCounts : Map.Map<Principal, Nat>;

  // ---- Audit Log ----
  public type AuditEntry = {
    timestamp : Int;
    action : Text;
    caller : Text;
    details : Text;
  };

  let auditLog : List.List<AuditEntry>;

  // Appends an audit entry (capped at 1000 to prevent unbounded memory growth)
  func _logAudit(caller : Principal, action : Text, details : Text) {
    if (auditLog.size() < 1000) {
    auditLog.add({
      timestamp = Time.now();
      action;
      caller = caller.toText();
      details;
    });
    };
  };

  /// Admin-only query to retrieve the audit log of sensitive actions.
  public query ({ caller }) func getAuditLog() : async [AuditEntry] {
    if (not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can view the audit log");
    };
    auditLog.toArray();
  };

  /// Returns the number of venue submissions made by the calling principal.
  public query ({ caller }) func getMySubmissionCount() : async Nat {
    switch (venueSubmissionCounts.get(caller)) {
      case (?n) { n };
      case null { 0 };
    };
  };

  public query func getVenueSubmissionCount(user : Principal) : async Nat {
    switch (venueSubmissionCounts.get(user)) {
      case (?n) { n };
      case null { 0 };
    };
  };

  public query func getVenueInfoMessage() : async Text {
    "\nWelcome to RhumbaVenuesLiveKin! Find authentic Rhumba experiences across the US.\n\nTrusted Venues:\n- Curated for quality and cultural authenticity\n- Approved by our dedicated team\n- Includes both established venues and regular companies\n- Family-friendly options available\nLive Events:\n- Weekly, monthly, and special events\n- Detailed schedule and venue information\n- Follow your favorite places for updates\nUnique Features:\n- Full venue details (hours, guidelines, highlights)\n- Amenities, drink and snack options\n- Group discounts and event calendars\nHow It Works:\n1. Explore - Browse venues and events\n2. Experience - Enjoy authentic Rhumba\n3. Submit - Share your favorite venues\n";
  };

  public query func getVenuesByLocationSorted(latitude : Float, longitude : Float, radius : Float) : async [Venue] {
    let filtered = venues.filter(
      func(_id, venue) {
        venue.venue_status == "approved" and distance(latitude, longitude, venue.address.latitude, venue.address.longitude) <= radius;
      }
    );
    let array = filtered.values().toArray();
    array.sort(
      func(venue1, venue2) {
        let distance1 = distance(latitude, longitude, venue1.address.latitude, venue1.address.longitude);
        let distance2 = distance(latitude, longitude, venue2.address.latitude, venue2.address.longitude);
        if (distance1 < distance2) { return #less };
        if (distance1 > distance2) { return #greater };
        #equal;
      }
    );
  };

  public query func getLiveEventsToday(latitude : Float, longitude : Float, radius : Float) : async [LiveEvent] {
    let filtered = liveEvents.filter(
      func(_id, event) {
        switch (venues.get(event.title)) {
          case (?venue) {
            venue.venue_status == "approved" and eventDateMatchesToday(event) and distance(latitude, longitude, venue.address.latitude, venue.address.longitude) <= radius;
          };
          case null { false };
        };
      }
    );
    filtered.values().toArray();
  };

  public query func getApprovedVenues() : async [Venue] {
    venues.values().toArray().filter(
      func(venue) {
        venue.venue_status == "approved";
      }
    );
  };

  public shared ({ caller }) func submitVenue(venue : Venue) : async () {
    if (caller.isAnonymous()) {
      Runtime.trap("Unauthorized: Must be logged in to submit venues");
    };

    // --- Rate limiting: max 5 submissions per principal ---
    let currentCount = switch (venueSubmissionCounts.get(caller)) {
      case (?n) { n };
      case null { 0 };
    };
    if (currentCount >= 5) {
      Runtime.trap("Submission limit reached.");
    };

    // --- Input validation ---
    if (venue.name.size() == 0 or venue.name.size() > 256) {
      Runtime.trap("Venue name must be between 1 and 256 characters.");
    };
    if (venue.description.size() > 2000) {
      Runtime.trap("Venue description must not exceed 2000 characters.");
    };
    if (venue.contact_info.size() > 128) {
      Runtime.trap("Contact info must not exceed 128 characters.");
    };
    if (venue.phone_number.size() > 128) {
      Runtime.trap("Phone number must not exceed 128 characters.");
    };
    if (venue.website.size() > 0 and not venue.website.startsWith(#text "http://") and not venue.website.startsWith(#text "https://")) {
      Runtime.trap("Website URL must start with http:// or https://");
    };
    if (venue.address.city.size() > 128) {
      Runtime.trap("City must not exceed 128 characters.");
    };
    if (venue.address.state.size() > 128) {
      Runtime.trap("State must not exceed 128 characters.");
    };
    if (venue.address.country.size() > 128) {
      Runtime.trap("Country must not exceed 128 characters.");
    };

    // --- GPS coordinate precision: round to 5 decimal places (~1 metre) ---
    let roundedLat = (venue.address.latitude * 100000.0).toInt().toFloat() / 100000.0;
    let roundedLon = (venue.address.longitude * 100000.0).toInt().toFloat() / 100000.0;
    let roundedAddress = { venue.address with latitude = roundedLat; longitude = roundedLon };

    let pendingVenue = {
      venue with
      address = roundedAddress;
      venue_status = "pending";
      approved = false;
      rejected = false;
      // Always override submitted_by with verified caller — never trust frontend value
      submitted_by = caller.toText();
      date_submitted = Time.now();
      last_modified = Time.now();
    };

    venues.add(pendingVenue.id, pendingVenue);
    venueSubmissionCounts.add(caller, currentCount + 1);

    _logAudit(caller, "submitVenue", "Submitted venue: " # pendingVenue.name);

    // Non-blocking email alert — submission succeeds regardless of email outcome
    let callerText = caller.toText();
    let callerShort = if (callerText.size() > 16) {
      var s = "";
      var count = 0;
      for (c in callerText.chars()) {
        if (count < 16) { s := s # c.toText(); count += 1 };
      };
      s;
    } else { callerText };
    let nowSecs = Time.now() / 1_000_000_000;
    let emailBody = "<h2>New Venue Submitted</h2>" #
      "<p><b>Venue Name:</b> " # pendingVenue.name # "</p>" #
      "<p><b>Submitted By:</b> " # callerShort # "...</p>" #
      "<p><b>Timestamp (Unix):</b> " # nowSecs.toText() # "</p>";
    try {
      ignore await EmailClient.sendServiceEmail(
        "mawalkingradio",
        ["info@mawalkingradio.com"],
        "New Venue Submitted",
        emailBody
      );
    } catch (_e) {
      _logAudit(caller, "submitVenue:emailFailed", "Email alert failed for venue: " # pendingVenue.name);
    };
  };

  public query ({ caller }) func getAllVenues() : async [Venue] {
    if (not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can view all venues");
    };
    venues.values().toArray();
  };

  public query ({ caller }) func getPendingVenues() : async [Venue] {
    if (not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can view pending venues");
    };
    venues.values().toArray().filter(
      func(venue) {
        venue.venue_status == "pending";
      }
    );
  };

  public shared ({ caller }) func approveVenue(venueId : Text) : async () {
    if (not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can approve venues");
    };

    switch (venues.get(venueId)) {
      case (?venue) {
        let approvedVenue = {
          venue with
          venue_status = "approved";
          approved = true;
          rejected = false;
          last_modified = Time.now();
        };
        venues.add(venueId, approvedVenue);
        _logAudit(caller, "approveVenue", "Approved venue id: " # venueId);
      };
      case null {
        Runtime.trap("Venue not found");
      };
    };
  };

  public shared ({ caller }) func rejectVenue(venueId : Text) : async () {
    if (not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can reject venues");
    };

    switch (venues.get(venueId)) {
      case (?venue) {
        let rejectedVenue = {
          venue with
          venue_status = "rejected";
          approved = false;
          rejected = true;
          last_modified = Time.now();
        };
        venues.add(venueId, rejectedVenue);
        _logAudit(caller, "rejectVenue", "Rejected venue id: " # venueId);
      };
      case null {
        Runtime.trap("Venue not found");
      };
    };
  };

  public shared ({ caller }) func updateVenue(venueId : Text, updatedVenue : Venue) : async () {
    if (not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can update venues");
    };

    switch (venues.get(venueId)) {
      case (?_existingVenue) {
        let modifiedVenue = {
          updatedVenue with
          id = venueId;
          last_modified = Time.now();
        };
        venues.add(venueId, modifiedVenue);
        _logAudit(caller, "updateVenue", "Updated venue id: " # venueId);
      };
      case null {
        Runtime.trap("Venue not found");
      };
    };
  };

  public shared ({ caller }) func removeVenue(venueId : Text) : async () {
    if (not _isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can remove venues");
    };

    switch (venues.get(venueId)) {
      case (?_venue) {
        venues.remove(venueId);
        _logAudit(caller, "removeVenue", "Removed venue id: " # venueId);
      };
      case null {
        Runtime.trap("Venue not found");
      };
    };
  };

  //---------------- Helper Functions ----------------------
  func distance(lat1 : Float, lon1 : Float, lat2 : Float, lon2 : Float) : Float {
    let earthRadius = 6371.0;
    let dLat = degreesToRadians(lat2 - lat1);
    let dLon = degreesToRadians(lon2 - lon1);

    let a = Float.pow(Float.sin(dLat / 2.0), 2.0) +
      Float.cos(degreesToRadians(lat1)) *
      Float.cos(degreesToRadians(lat2)) *
      Float.pow(Float.sin(dLon / 2.0), 2.0);
    let c = 2.0 * Float.arctan2(Float.sqrt(a), Float.sqrt(1.0 - a));
    earthRadius * c;
  };

  func degreesToRadians(degrees : Float) : Float {
    degrees * (3.141592653589793 / 180.0);
  };

  func eventDateMatchesToday(event : LiveEvent) : Bool {
    let currentTime = Time.now();
    let secondsInADay : Int = 86_400_000_000_000;
    let startOfToday = (currentTime / secondsInADay) * secondsInADay;
    let endOfToday = startOfToday + secondsInADay;
    event.event_date >= startOfToday and event.event_date < endOfToday;
  };

  public query func getVenueByCoordinates(lat : Text, long : Text) : async {
    venues : [Venue];
    message : Text;
  } {
    let filteredVenues = venues.values().toArray().filter(
      func(venue) {
        venue.venue_status == "approved" and venue.latitude == lat and venue.longitude == long;
      }
    );

    let message = if (filteredVenues.size() > 0) {
      filteredVenues[0].name.concat(" Located at: ").concat(lat).concat(", ").concat(long);
    } else {
      "No venues found at these coordinates. Check the venue map for more options.";
    };

    {
      venues = filteredVenues;
      message;
    };
  };

  public query func getVenueByName(venueName : Text) : async {
    venues : [Venue];
    message : Text;
  } {
    let filteredVenues = venues.values().toArray().filter(
      func(venue) {
        venue.venue_status == "approved" and Text.equal(venue.name, venueName);
      }
    );

    let message = if (filteredVenues.size() > 0) {
      filteredVenues[0].name.concat(" at your service!");
    } else {
      "No matching venue found. Try providers page for more options.";
    };

    {
      venues = filteredVenues;
      message;
    };
  };

  // v174+ - inline healthCheck with zero computation and zero dependencies
  /// Immediate connectivity ping — returns true with zero computation.
  /// Called by the frontend on startup to verify backend reachability.
  public query func healthCheck() : async Bool { true };

  public shared func getSchedule() : async Text {
    let extraHeaders : [{ name : Text; value : Text }] = [];
    let url = "https://www.mawalkingradio.app/api/station/mawalking_radio/schedule";

    let response = await OutCall.httpGetRequest(url, extraHeaders, transform);

    if (response.size() < 2) {
      "[]";
    } else {
      response;
    };
  };

  // ---- OQL (Data Intelligence) ----
  // Exposes primary stored collections for natural-language querying by the
  // Caffeine Data Intelligence agent. Controller-only access; data stays
  // private to non-controllers. Additive — does not alter existing API.
  include Expose({
    entities = [
      venues.toEntityManual("venue", "Venue", "id")
        .payload("name", func(v : Venue) : Text { v.name })
        .payload("description", func(v : Venue) : Text { v.description })
        .payload("address_street", func(v : Venue) : Text { v.address.street })
        .payload("address_city", func(v : Venue) : Text { v.address.city })
        .payload("address_state", func(v : Venue) : Text { v.address.state })
        .payload("address_country", func(v : Venue) : Text { v.address.country })
        .payload("address_postal_code", func(v : Venue) : Text {
          switch (v.address.postal_code) {
            case null "";
            case (?t) t;
          }
        })
        .payload("address_latitude", func(v : Venue) : Float { v.address.latitude })
        .payload("address_longitude", func(v : Venue) : Float { v.address.longitude })
        .payload("contact_info", func(v : Venue) : Text { v.contact_info })
        .payload("music_genre", func(v : Venue) : Text { v.music_genre })
        .payload("is_family_friendly", func(v : Venue) : Bool { v.is_family_friendly })
        .payload("rating", func(v : Venue) : Float { v.rating })
        .payload("hours_of_operation", func(v : Venue) : Text { v.hours_of_operation })
        .payload("amenities", func(v : Venue) : Text {
          var result = "";
          var first = true;
          for (a in v.amenities.vals()) {
            if (first) { first := false } else { result #= ", " };
            result #= a
          };
          result
        })
        .payload("website", func(v : Venue) : Text { v.website })
        .payload("submitted_by", func(v : Venue) : Text { v.submitted_by })
        .payload("date_submitted", func(v : Venue) : Int { v.date_submitted })
        .payload("last_modified", func(v : Venue) : Int { v.last_modified })
        .payload("coordinator", func(v : Venue) : Text { v.coordinator })
        .payload("venue_type", func(v : Venue) : Text { v.venue_type })
        .payload("venue_status", func(v : Venue) : Text { v.venue_status })
        .payload("amenities_string", func(v : Venue) : Text { v.amenities_string })
        .payload("approved", func(v : Venue) : Bool { v.approved })
        .payload("rejected", func(v : Venue) : Bool { v.rejected })
        .payload("latitude", func(v : Venue) : Text { v.latitude })
        .payload("longitude", func(v : Venue) : Text { v.longitude })
        .payload("ac_logo", func(v : Venue) : Text { v.ac_logo })
        .payload("map_url", func(v : Venue) : Text { v.map_url })
        .payload("ven_map_url", func(v : Venue) : Text { v.ven_map_url })
        .payload("phone_number", func(v : Venue) : Text { v.phone_number })
        .payload("dancing", func(v : Venue) : Text { v.dancing })
        .payload("weekly_events", func(v : Venue) : Text { v.weekly_events })
        .payload("cover_charge", func(v : Venue) : Text { v.cover_charge })
        .payload("group_discount", func(v : Venue) : Text { v.group_discount })
        .payload("highlight_quote", func(v : Venue) : Text { v.highlight_quote })
        .payload("event_calendar", func(v : Venue) : Text { v.event_calendar })
        .payload("drink_discounts", func(v : Venue) : Text { v.drink_discounts })
        .payload("kitchen", func(v : Venue) : Text { v.kitchen })
        .build(),

      liveEvents.toEntity("liveEvent", "LiveEvent", "title")
        .sample({
          title = "";
          event_date = 0;
          start_time = 0;
          end_time = 0;
          description = "";
          live_music = false;
          dance_floor = false;
          cover_charge = false;
        })
        .build(),

      userProfiles.toEntity("userProfile", "UserProfile", "name")
        .sample({ name = "" })
        .build(),

      pushSubscriptions.toEntity("pushSubscription", "PushSubscription", "endpoint")
        .sample({ endpoint = ""; auth = ""; p256dh = ""; status = ""; createdAt = 0 })
        .build(),
    ];
  });
};
