module {
  // A single now-playing track as parsed from the AzuraCast now-playing API.
  // `id` is the stable track identifier (song id, or artist+title fallback).
  public type TrackInfo = {
    id : Text;
    artist : Text;
    title : Text;
    albumArt : ?Text;
  };

  // Mutable push-domain state shared with the push mixin. Wrapped in a record
  // so mixin mutations propagate back to the actor (var params are by-value).
  public type PushState = {
    var lastProcessedTrack : ?TrackInfo;
    var pushEnabled : Bool;
  };
};
