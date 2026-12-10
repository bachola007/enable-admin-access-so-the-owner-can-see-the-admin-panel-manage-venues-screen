// Hardcode the admin principal so the user is recognized as admin in BOTH
// draft and production, independent of any deploy-time injected value.
// OldActor = the 12-field shape produced by the preceding migration
//   (20260807_142200.mo), which passed the previously-injected admin principal
//   through unchanged.
// NewActor = the same 12 fields, but ADMIN_PRINCIPAL is now the fixed principal
//   of the app owner. This is a forward-only change: the preceding migration is
//   frozen (already deployed), so the fixed value is supplied here.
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

  // PushSubscription mirrors main.mo's type PushSubscription
  type PushSubscription = {
    endpoint : Text;
    auth : Text;
    p256dh : Text;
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

  // OldActor = the 12-field shape produced by the preceding migration.
  type OldActor = {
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
  };

  // NewActor = the same 12 fields, with ADMIN_PRINCIPAL hardcoded to the owner.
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
  };

  public func migration(old : OldActor) : NewActor {
    {
      ADMIN_PRINCIPAL = Principal.fromText("arcpf-sr4po-v5fwq-gazkj-iaftu-igjwe-dbv6e-d5f6m-opw4p-tecwd-wqe");
      accessControlState = old.accessControlState;
      auditLog = old.auditLog;
      checkIntervalSeconds = old.checkIntervalSeconds;
      danceHalls = old.danceHalls;
      liveEvents = old.liveEvents;
      pushSubscriptions = old.pushSubscriptions;
      radioStreamUrl = old.radioStreamUrl;
      requests = old.requests;
      userProfiles = old.userProfiles;
      venueSubmissionCounts = old.venueSubmissionCounts;
      venues = old.venues;
    };
  };
};
