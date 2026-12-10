// Forward-only migration adding the server-side push notification system.
// OldActor = the 12-field shape produced by 20260910_000000.mo (frozen).
// NewActor = the same 12 fields plus 4 new push fields:
//   pushState              (last-processed track + master on/off toggle)
//   vapidPublicKey         (public VAPID key exposed to clients)
//   nowPlayingUrl          (AzuraCast now-playing endpoint)
//   trackPollIntervalSeconds (track-poll interval, default 60s)
// The existing pushSubscriptions gain `status` and `createdAt`.
import Map "mo:core/Map";
import List "mo:core/List";
import Principal "mo:core/Principal";

module {
  // UserRole mirrors mo:caffeineai-authorization/access-control.UserRole
  type UserRole = {
    #admin;
    #user;
    #guest;
  };

  // Address mirrors main.mo's public type Address
  type Address = {
    street : Text;
    city : Text;
    state : Text;
    country : Text;
    postal_code : ?Text;
    latitude : Float;
    longitude : Float;
  };

  // Venue mirrors main.mo's public type Venue
  type Venue = {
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

  // LiveEvent mirrors main.mo's public type LiveEvent
  type LiveEvent = {
    title : Text;
    event_date : Int;
    start_time : Int;
    end_time : Int;
    description : Text;
    live_music : Bool;
    dance_floor : Bool;
    cover_charge : Bool;
  };

  // Old push subscription shape (no status/createdAt)
  type OldPushSubscription = {
    endpoint : Text;
    auth : Text;
    p256dh : Text;
  };

  // New push subscription shape with lifecycle status + createdAt
  type PushSubscription = {
    endpoint : Text;
    auth : Text;
    p256dh : Text;
    status : Text;
    createdAt : Int;
  };

  // UserProfile mirrors main.mo's public type UserProfile
  type UserProfile = {
    name : Text;
  };

  // AuditEntry mirrors main.mo's public type AuditEntry
  type AuditEntry = {
    timestamp : Int;
    action : Text;
    caller : Text;
    details : Text;
  };

  // AccessControlState mirrors mo:caffeineai-authorization/access-control.AccessControlState
  type AccessControlState = {
    var adminAssigned : Bool;
    userRoles : Map.Map<Principal, UserRole>;
  };

  // TrackInfo mirrors types/push.mo
  type TrackInfo = {
    id : Text;
    artist : Text;
    title : Text;
    albumArt : ?Text;
  };

  // PushState mirrors types/push.mo
  type PushState = {
    var lastProcessedTrack : ?TrackInfo;
    var pushEnabled : Bool;
  };

  // OldActor = the 12-field shape produced by 20260910_000000.mo.
  type OldActor = {
    ADMIN_PRINCIPAL : Principal;
    accessControlState : AccessControlState;
    auditLog : List.List<AuditEntry>;
    checkIntervalSeconds : Nat;
    danceHalls : Map.Map<Text, Venue>;
    liveEvents : Map.Map<Text, LiveEvent>;
    pushSubscriptions : Map.Map<Principal, OldPushSubscription>;
    radioStreamUrl : Text;
    requests : List.List<(Int, Text)>;
    userProfiles : Map.Map<Principal, UserProfile>;
    venueSubmissionCounts : Map.Map<Principal, Nat>;
    venues : Map.Map<Text, Venue>;
  };

  // NewActor = the same 12 fields plus the 4 new push fields.
  type NewActor = {
    ADMIN_PRINCIPAL : Principal;
    accessControlState : AccessControlState;
    auditLog : List.List<AuditEntry>;
    checkIntervalSeconds : Nat;
    danceHalls : Map.Map<Text, Venue>;
    liveEvents : Map.Map<Text, LiveEvent>;
    pushSubscriptions : Map.Map<Principal, PushSubscription>;
    radioStreamUrl : Text;
    requests : List.List<(Int, Text)>;
    userProfiles : Map.Map<Principal, UserProfile>;
    venueSubmissionCounts : Map.Map<Principal, Nat>;
    venues : Map.Map<Text, Venue>;
    pushState : PushState;
    vapidPublicKey : { var value : Text };
    nowPlayingUrl : Text;
    trackPollIntervalSeconds : Nat;
  };

  public func migration(old : OldActor) : NewActor {
    // Existing subscriptions gain status="active" and a placeholder createdAt.
    let pushSubscriptions = old.pushSubscriptions.map<Principal, OldPushSubscription, PushSubscription>(
      func(_, sub) {
        {
          endpoint = sub.endpoint;
          auth = sub.auth;
          p256dh = sub.p256dh;
          status = "active";
          createdAt = 0;
        };
      }
    );
    {
      ADMIN_PRINCIPAL = old.ADMIN_PRINCIPAL;
      accessControlState = old.accessControlState;
      auditLog = old.auditLog;
      checkIntervalSeconds = old.checkIntervalSeconds;
      danceHalls = old.danceHalls;
      liveEvents = old.liveEvents;
      pushSubscriptions;
      radioStreamUrl = old.radioStreamUrl;
      requests = old.requests;
      userProfiles = old.userProfiles;
      venueSubmissionCounts = old.venueSubmissionCounts;
      venues = old.venues;
      pushState = { var lastProcessedTrack = null; var pushEnabled = true };
      vapidPublicKey = { var value = "" };
      nowPlayingUrl = "https://www.mawalkingradio.app/api/nowplaying/mawalking_radio";
      trackPollIntervalSeconds = 60;
    };
  };
};
