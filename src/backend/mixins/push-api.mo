import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Text "mo:core/Text";
import Time "mo:core/Time";
import Int "mo:core/Int";
import Blob "mo:core/Blob";
import Base64 "mo:core/Base64";
import Timer "mo:core/Timer";
import Runtime "mo:core/Runtime";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import { ic } "mo:ic";
import Call "mo:ic/Call";
import Sha256 "mo:sha2/Sha256";
import Common "../types/common";
import Types "../types/push";
import PushLib "../lib/push";

mixin (
  pushState : Types.PushState,
  pushSubscriptions : Map.Map<Principal, Common.PushSubscription>,
  vapidPublicKey : { var value : Text },
  nowPlayingUrl : Text,
  trackPollIntervalSeconds : Nat,
  isAdmin : (Principal) -> Bool,
  transform : OutCall.Transform
) {
  // ---- base64url (RFC 4648 §5, no padding) ----
  func base64UrlEncode(blob : Blob) : Text {
    let b64 = Base64.encode(blob);
    b64.trimEnd(#char '=').replace(#char '+', "-").replace(#char '/', "_");
  };

  // Extract the push-service origin (scheme://host) from a subscription endpoint.
  func extractOrigin(url : Text) : Text {
    let parts = url.split(#text "://");
    switch (parts.next()) {
      case (?scheme) {
        switch (parts.next()) {
          case (?rest) {
            let host = switch (rest.split(#text "/").next()) {
              case (?h) { h };
              case null { rest };
            };
            scheme # "://" # host;
          };
          case null { url };
        };
      };
      case null { url };
    };
  };

  // Ensure the public VAPID key is cached (fetched once from the management
  // canister's ECDSA key). The private key never leaves the IC.
  func ensureVapidPublicKey() : async Text {
    if (vapidPublicKey.value.size() > 0) {
      vapidPublicKey.value;
    } else {
      let result = await ic.ecdsa_public_key({
        key_id = { name = "key_1"; curve = #secp256k1 };
        canister_id = null;
        derivation_path = [];
      });
      let key = base64UrlEncode(result.public_key);
      vapidPublicKey.value := key;
      key;
    };
  };

  // Build a VAPID JWT (ES256) signed server-side via the IC management
  // canister's sign_with_ecdsa. aud = push-service origin, exp <= 24h.
  func buildVapidJwt(endpoint : Text) : async Text {
    let origin = extractOrigin(endpoint);
    let header = "{\"typ\":\"JWT\",\"alg\":\"ES256\"}";
    let nowSecs = Time.now() / 1_000_000_000;
    let exp = nowSecs + 12 * 3600;
    let payload = "{\"aud\":\"" # origin # "\",\"exp\":" # exp.toText() # ",\"sub\":\"mailto:info@mawalkingradio.com\"}";
    let signingInput = base64UrlEncode(header.encodeUtf8()) # "." # base64UrlEncode(payload.encodeUtf8());
    let hash = Sha256.fromBlob(#sha256, signingInput.encodeUtf8());
    let result = await Call.signWithEcdsa({
      message_hash = hash;
      derivation_path = [];
      key_id = { name = "key_1"; curve = #secp256k1 };
    });
    signingInput # "." # base64UrlEncode(result.signature);
  };

  // ---- Hand-rolled JSON field extraction (no 'json' mops package) ----
  // The AzuraCast now-playing response is a known shape:
  //   now_playing.song.{ id, artist, title, art }
  // We locate the "now_playing" object, then the "song" object, then pull the
  // quoted/number values for id, artist, title, art. This avoids the 'json'
  // mops package, which has a dependency conflict in this project.

  // Return the text after the first occurrence of `key`, or null.
  func afterKey(text : Text, key : Text) : ?Text {
    let parts = text.split(#text key);
    switch (parts.next()) {
      case null { null };
      case (?_) {
        switch (parts.next()) {
          case null { null };
          case (?rest) { ?rest };
        };
      };
    };
  };

  // Read characters from `text` until any of `stops` is reached (exclusive).
  func readUntilAny(text : Text, stops : [Char]) : Text {
    var result = "";
    for (c in text.chars()) {
      var stop = false;
      for (s in stops.values()) {
        if (c == s) { stop := true };
      };
      if (stop) { break };
      result #= c.toText();
    };
    result;
  };

  // Read the JSON value token following a key: a quoted string or a bare
  // number/token. Returns null when the value is empty.
  func readValue(text : Text) : ?Text {
    if (text.startsWith(#text "\"")) {
      let afterQuote = text.trimStart(#text "\"");
      let value = readUntilAny(afterQuote, ['\"']);
      if (value.size() == 0) { null } else { ?value };
    } else {
      let value = readUntilAny(text, [',', '}']);
      let trimmed = value.trim(#text " \t\r\n");
      if (trimmed.size() == 0) { null } else { ?trimmed };
    };
  };

  // Extract the value for a JSON key like "artist" from a text region.
  func extractField(text : Text, key : Text) : ?Text {
    switch (afterKey(text, "\"" # key # "\"")) {
      case null { null };
      case (?rest) {
        let afterColon = rest.trimStart(#text " \t\r\n:");
        readValue(afterColon);
      };
    };
  };

  func parseNowPlaying(response : Text) : ?Types.TrackInfo {
    switch (afterKey(response, "\"now_playing\"")) {
      case null { null };
      case (?np) {
        switch (afterKey(np, "\"song\"")) {
          case null { null };
          case (?song) {
            let id = extractField(song, "id") ?? "";
            let artist = extractField(song, "artist") ?? "";
            let title = extractField(song, "title") ?? "";
            let art = extractField(song, "art");
            // Skip when track info is incomplete.
            if (artist.size() == 0 or title.size() == 0) {
              null;
            } else {
              ?{ id; artist; title; albumArt = art };
            };
          };
        };
      };
    };
  };

  // ---- Push delivery ----
  func deliverPush(principal : Principal, sub : Common.PushSubscription, track : ?Types.TrackInfo) : async () {
    let jwt = await buildVapidJwt(sub.endpoint);
    let pubKey = await ensureVapidPublicKey();
    let body = switch (track) {
      case (?t) { PushLib.buildNotificationPayload(t) };
      case null { "" };
    };
    let headers = [
      { name = "Authorization"; value = "vapid t=" # jwt # ", k=" # pubKey },
      { name = "TTL"; value = "86400" },
      { name = "Content-Type"; value = "application/octet-stream" },
    ];
    let response = try {
      await OutCall.httpRequest({
        url = sub.endpoint;
        method = #post;
        headers;
        body = ?(body.encodeUtf8());
        maxResponseBytes = 1000;
        transform;
      });
    } catch (_) {
      return;
    };
    let status = response.status;
    // 404/410 = permanently invalid — remove the subscription.
    if (status == 404 or status == 410) {
      pushSubscriptions.remove(principal);
    };
    // 429 / 5xx are transient — the recurring poll retries on the next change.
  };

  func deliverToAll(track : ?Types.TrackInfo) : async () {
    let subs = pushSubscriptions.toArray();
    for ((principal, sub) in subs.values()) {
      if (sub.status == "active") {
        await deliverPush(principal, sub, track);
      };
    };
  };

  // ---- Server-side track detection (recurring timer) ----
  func pollTrack() : async () {
    let response = try {
      await OutCall.httpGetRequest(nowPlayingUrl, [], transform);
    } catch (_) {
      return; // AzuraCast unavailable — skip this cycle.
    };
    let track = parseNowPlaying(response);
    switch (track) {
      case (?t) {
        if (PushLib.trackChanged(pushState.lastProcessedTrack, t)) {
          pushState.lastProcessedTrack := ?t;
          if (pushState.pushEnabled) {
            await deliverToAll(?t);
          };
        };
      };
      case null { /* incomplete track — skip */ };
    };
  };

  // Schedule the recurring track-poll timer (respects the configured interval).
  // The `system` capability is only available inside an async body or system
  // method, so this helper is invoked once from the actor's heartbeat.
  func scheduleTrackPoll() : async () {
    ignore Timer.recurringTimer<system>(#seconds(trackPollIntervalSeconds), pollTrack);
  };

  // ---- Public API ----
  public shared func getVapidPublicKey() : async Text {
    await ensureVapidPublicKey();
  };

  public query func getCurrentTrack() : async ?Types.TrackInfo {
    pushState.lastProcessedTrack;
  };

  public query func getPushEnabled() : async Bool {
    pushState.pushEnabled;
  };

  public shared ({ caller }) func setPushEnabled(enabled : Bool) : async () {
    if (caller.isAnonymous()) {
      Runtime.trap("Unauthorized: Must be logged in to toggle notifications");
    };
    pushState.pushEnabled := enabled;
  };

  // Removes the CALLER's own subscription from the pushSubscriptions map.
  // This is the per-user disable flow: once removed, the caller's subscription
  // no longer exists, so it never receives pushes (delivery iterates the map).
  public shared ({ caller }) func removePushSubscription() : async () {
    if (caller.isAnonymous()) {
      Runtime.trap("Unauthorized: Must be logged in to disable notifications");
    };
    pushSubscriptions.remove(caller);
  };

  public shared ({ caller }) func sendTestPush() : async () {
    if (not isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can send test pushes");
    };
    await deliverToAll(null);
  };

  public shared ({ caller }) func triggerTrackCheck() : async () {
    if (not isAdmin(caller)) {
      Runtime.trap("Unauthorized: Only admins can trigger track checks");
    };
    await pollTrack();
  };
};
