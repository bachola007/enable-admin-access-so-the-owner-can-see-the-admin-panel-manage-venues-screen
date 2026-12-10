import Types "../types/push";

module {
  // Extract a stable identifier from a track (song id, or artist+title fallback).
  public func extractTrackId(track : Types.TrackInfo) : Text {
    if (track.id.size() > 0) {
      track.id;
    } else {
      track.artist # " - " # track.title;
    };
  };

  // True only when the current track differs from the last-processed one.
  public func trackChanged(last : ?Types.TrackInfo, current : Types.TrackInfo) : Bool {
    switch (last) {
      case (?l) { extractTrackId(l) != extractTrackId(current) };
      case null { true };
    };
  };

  // Build the minimal wake-up payload the service worker receives on a push.
  // The service worker fetches full track content from the backend on receipt.
  public func buildNotificationPayload(track : Types.TrackInfo) : Text {
    "{\"trackId\":\"" # track.id # "\"}";
  };
};
