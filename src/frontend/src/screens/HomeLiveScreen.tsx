import {
  ChevronRight,
  Loader2,
  MapPin,
  Pause,
  Play,
  Radio,
} from "lucide-react";
import React, { useEffect } from "react";
import ShareButton from "../components/ShareButton";
import TrackTitleMarquee from "../components/player/TrackTitleMarquee";
import LiveBadge from "../components/status/LiveBadge";
import VenueCard from "../components/venues/VenueCard";
import { useAdminRole } from "../hooks/useAdminRole";
import { useUserLocation } from "../hooks/useUserLocation";
import { useAllVenues, useNearbyVenues } from "../hooks/useVenueQueries";

interface NowPlayingMeta {
  title?: string;
  artist?: string;
  albumArt?: string;
}

interface HomeLiveScreenProps {
  isPlaying: boolean;
  isLoading: boolean;
  onTogglePlay: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  nowPlaying: NowPlayingMeta;
  onNavigateToVenueList: () => void;
  onNavigateToVenueDetail: (venueId: string) => void;
}

export default function HomeLiveScreen({
  isPlaying,
  isLoading,
  onTogglePlay,
  nowPlaying,
  onNavigateToVenueList,
  onNavigateToVenueDetail,
}: HomeLiveScreenProps) {
  const { isAdmin, isLoading: isAdminLoading } = useAdminRole();

  const {
    location,
    isLoading: locationLoading,
    permissionState,
    hasAttempted,
    requestLocation,
  } = useUserLocation();

  // Auto-request location on mount (non-admins only).
  // Wait for the backend admin check to resolve before deciding: for an
  // authenticated admin, isAdmin starts false while the check is in flight, so
  // requesting location here would fire prematurely. Gating on isAdminLoading
  // keeps the decision from being made before the admin status is known.
  useEffect(() => {
    if (isAdminLoading) return;
    if (!isAdmin && !hasAttempted && !locationLoading) {
      requestLocation();
    }
  }, [isAdmin, isAdminLoading, hasAttempted, locationLoading, requestLocation]);

  const { data: nearbyVenues = [] } = useNearbyVenues(
    location?.latitude ?? null,
    location?.longitude ?? null,
    25,
  );

  const { data: allVenues = [] } = useAllVenues(isAdmin);

  const topVenues = isAdmin ? allVenues.slice(0, 3) : nearbyVenues.slice(0, 3);

  const trackTitle = nowPlaying.title || "Mawalking Radio";
  const artistName = nowPlaying.artist || "Live Rhumba";

  return (
    <main className="flex flex-col min-h-screen w-full">
      {/* Share button — fixed top-right */}
      <div className="fixed top-2 right-3 z-40">
        <ShareButton className="w-11 h-11 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-white hover:bg-white/25" />
      </div>

      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center px-4 pt-16 pb-6 text-center">
        {/* Station Icon + Name */}
        <div className="mb-6">
          <div className="w-20 h-20 rounded-full bg-primary/20 border-2 border-primary/40 flex items-center justify-center mx-auto mb-4 shadow-lg">
            <Radio className="w-10 h-10 text-primary" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            Mawalking Radio
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live Rhumba Music
          </p>
        </div>

        {/* Live Badge */}
        <div className="mb-5">
          <LiveBadge />
        </div>

        {/* Album Art */}
        {nowPlaying.albumArt && (
          <div className="w-48 h-48 rounded-2xl overflow-hidden shadow-2xl mb-6 mx-auto">
            <img
              src={nowPlaying.albumArt}
              alt="Album art"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          </div>
        )}

        {/* Now Playing Info — marquee for track name */}
        <div className="w-full max-w-xs mb-6">
          <TrackTitleMarquee
            title={trackTitle}
            className="text-lg font-bold text-foreground mb-1"
            speed={50}
          />
          <p className="text-sm text-muted-foreground truncate mt-1">
            {artistName}
          </p>
        </div>

        {/* Main Play/Pause Button — white for visibility */}
        <div className="flex items-center justify-center mb-4">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={isLoading}
            data-ocid="home.play_button"
            className="w-20 h-20 rounded-full bg-white flex items-center justify-center shadow-xl transition-all duration-200 btn-press focus:outline-none focus:ring-4 focus:ring-white/40 disabled:opacity-70"
            aria-label={isPlaying ? "Pause stream" : "Play live Rhumba"}
          >
            {isLoading ? (
              <Loader2
                className="w-8 h-8 text-primary animate-spin"
                aria-hidden="true"
              />
            ) : isPlaying ? (
              <Pause
                className="w-8 h-8 text-primary fill-primary"
                aria-hidden="true"
              />
            ) : (
              <Play
                className="w-8 h-8 text-primary fill-primary ml-1"
                aria-hidden="true"
              />
            )}
          </button>
        </div>

        <p className="text-sm text-muted-foreground font-medium">
          {isPlaying ? "Now streaming live" : "Tap to play live Rhumba"}
        </p>
      </section>

      {/* Nearby Venues Section */}
      <section className="px-4 pb-36">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-foreground">
            Rhumba Near You
          </h2>
          <button
            type="button"
            onClick={onNavigateToVenueList}
            data-ocid="home.see_all_venues_button"
            className="flex items-center gap-1 text-sm text-primary font-medium min-h-[44px] px-2 -mr-2"
            aria-label="See all venues"
          >
            See All
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Location Permission Prompt */}
        {!isAdmin &&
          permissionState === "prompt" &&
          !location &&
          !locationLoading && (
            <div className="glass-card rounded-xl p-4 mb-4">
              <div className="flex items-start gap-3">
                <MapPin
                  className="w-5 h-5 text-primary flex-shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground mb-1">
                    Find venues near you
                  </p>
                  <p className="text-xs text-muted-foreground mb-3">
                    We use your location to recommend nearby Rhumba venues and
                    events.
                  </p>
                  <button
                    type="button"
                    onClick={requestLocation}
                    data-ocid="home.allow_location_button"
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-white text-primary text-sm font-semibold transition-all duration-200 btn-press"
                  >
                    Allow Location
                  </button>
                </div>
              </div>
            </div>
          )}

        {/* Loading */}
        {!isAdmin && locationLoading && (
          <div className="flex items-center justify-center py-8">
            <Loader2
              className="w-6 h-6 text-primary animate-spin"
              aria-hidden="true"
            />
          </div>
        )}

        {/* Venues List */}
        {topVenues.length > 0 && (
          <div className="flex flex-col gap-3" data-ocid="home.venues_list">
            {topVenues.map((venue, index) => (
              <VenueCard
                key={venue.id}
                venue={venue}
                data-ocid={`home.venue_card.${index + 1}`}
                onDetailsClick={() => onNavigateToVenueDetail(venue.id)}
              />
            ))}
          </div>
        )}

        {/* No venues empty state */}
        {!locationLoading &&
          (isAdmin || location) &&
          topVenues.length === 0 && (
            <div
              className="glass-card rounded-xl p-4 text-center"
              data-ocid="home.venues_empty_state"
            >
              <MapPin
                className="w-8 h-8 text-muted-foreground mx-auto mb-2"
                aria-hidden="true"
              />
              <p className="text-sm text-muted-foreground">
                {isAdmin
                  ? "No venues found."
                  : "No Rhumba venues found nearby."}
              </p>
              <button
                type="button"
                onClick={onNavigateToVenueList}
                className="mt-3 text-sm text-primary font-medium min-h-[44px] px-4"
              >
                Browse all venues
              </button>
            </div>
          )}
      </section>
    </main>
  );
}
