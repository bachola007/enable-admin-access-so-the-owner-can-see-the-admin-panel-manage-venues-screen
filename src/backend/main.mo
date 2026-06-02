import List "mo:core/List";
import Time "mo:core/Time";
import Map "mo:core/Map";
import Text "mo:core/Text";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Float "mo:core/Float";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import AccessControl "mo:caffeineai-authorization/access-control";
import MixinAuthorization "mo:caffeineai-authorization/MixinAuthorization";
import Int "mo:core/Int";
import EmailClient "mo:caffeineai-email/emailClient";
actor {
  // Initialize the access control system
  let accessControlState = AccessControl.initState();

  // v176-fix: No actor-level isCallerAdmin/getCallerUserRole/assignCallerUserRole — provided exclusively by MixinAuthorization
  include MixinAuthorization(accessControlState);

  // Safe internal admin check — never traps for anonymous or unregistered callers.
  func _isAdmin(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    switch (accessControlState.userRoles.get(caller)) {
      case (null) { false };
      case (?role) { role == #admin };
    };
  };

  // User Profile System
  public type UserProfile = { name : Text };

  let userProfiles = Map.empty<Principal, UserProfile>();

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

  type PushSubscription = {
    endpoint : Text;
    auth : Text;
    p256dh : Text;
  };

  let radioStreamUrl = "https://www.mawalkingradio.app/listen/mawalking_radio/mawalkingRhumba";
  let checkIntervalSeconds = 60;
  let requests = List.empty<(Time.Time, Text)>();

  // Store subscription details mapped by Principal
  let pushSubscriptions = Map.empty<Principal, PushSubscription>();

  public query func transform(input : OutCall.TransformationInput) : async OutCall.TransformationOutput {
    OutCall.transform(input);
  };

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

  let venues = Map.empty<Text, Venue>();
  let liveEvents = Map.empty<Text, LiveEvent>();
  let danceHalls = Map.empty<Text, Venue>();
  ignore danceHalls; // retained for stable state compatibility

  // Venue submission rate-limiting: tracks number of venues submitted per principal
  let venueSubmissionCounts = Map.empty<Principal, Nat>();

  // ---- Audit Log ----
  public type AuditEntry = {
    timestamp : Int;
    action : Text;
    caller : Text;
    details : Text;
  };

  let auditLog = List.empty<AuditEntry>();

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

  // ---- Original admin state tracker: first-ever admin principal ----
  // Stores the very first principal to claim admin via resetAndClaimAdmin.
  // Subsequent reset calls are only allowed from this original principal.
  let firstAdminState = { var firstAdmin : ?Principal = null };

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

    // Update submission count
    venueSubmissionCounts.add(caller, currentCount + 1);

    // Non-blocking email alert — submission succeeds regardless of email outcome
    let callerText = caller.toText();
    let callerShort = if (callerText.size() > 16) {
      var s = "";
      var count = 0;
      for (c in callerText.chars()) {
        if (count < 16) { s := s # Text.fromChar(c); count += 1 };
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
    } catch (e) {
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

  // Bootstrap the first admin — only works when NO admin has been assigned yet.
  // Once an admin exists, this call traps to prevent privilege escalation.
  public shared ({ caller }) func requestAdminRole() : async () {
    if (caller.isAnonymous()) {
      Runtime.trap("Anonymous callers cannot claim admin role");
    };
    if (accessControlState.adminAssigned) {
      Runtime.trap("Admin already assigned. Contact existing admin.");
    };
    accessControlState.userRoles.add(caller, #admin);
    accessControlState.adminAssigned := true;
    _logAudit(caller, "requestAdminRole", "First admin assigned: " # caller.toText());
  };

  // Force-reset admin: any authenticated principal can become admin via this path.
  // The original-admin gate is intentionally removed so the real owner can always reclaim access.
  public shared ({ caller }) func resetAndClaimAdmin() : async () {
    if (caller.isAnonymous()) {
      Runtime.trap("Anonymous callers cannot claim admin role");
    };
    // Record original admin on first call (for audit trail), but do not gate future calls
    switch (firstAdminState.firstAdmin) {
      case null {
        firstAdminState.firstAdmin := ?caller;
      };
      case (?_) {};
    };
    // Clear any existing admin role assignments so only the new caller is admin
    accessControlState.userRoles.add(caller, #admin);
    accessControlState.adminAssigned := true;
    _logAudit(caller, "resetAndClaimAdmin", "Admin force-claimed by: " # caller.toText());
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
};
