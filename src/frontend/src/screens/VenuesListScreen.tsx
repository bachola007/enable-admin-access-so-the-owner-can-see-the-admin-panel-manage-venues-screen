import { AlertCircle, ChevronLeft, Info, Loader2, MapPin } from "lucide-react";
import React from "react";
import VenueCard from "../components/venues/VenueCard";
import { useAdminRole } from "../hooks/useAdminRole";
import { useUserLocation } from "../hooks/useUserLocation";
import { useAllVenues, useNearbyVenues } from "../hooks/useVenueQueries";

interface VenuesListScreenProps {
  onBack: () => void;
  onVenueDetail: (venueId: string) => void;
}

export default function VenuesListScreen({
  onBack,
  onVenueDetail,
}: VenuesListScreenProps) {
  const { isAdmin } = useAdminRole();

  const {
    location,
    isLoading: locationLoading,
    error: locationError,
    requestLocation,
  } = useUserLocation();

  const nearbyQuery = useNearbyVenues(
    location?.latitude ?? null,
    location?.longitude ?? null,
    25,
  );

  const allQuery = useAllVenues(isAdmin);

  const {
    data: venues = [],
    isLoading: venuesLoading,
    isError,
    refetch,
  } = isAdmin ? allQuery : nearbyQuery;

  const isLoading = (!isAdmin && locationLoading) || venuesLoading;

  return (
    <main className="flex flex-col min-h-screen w-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-6 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="w-11 h-11 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors btn-press focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Go back"
        >
          <ChevronLeft className="w-5 h-5 text-white" aria-hidden="true" />
        </button>
        <h1 className="text-xl font-bold text-white">Rhumba Venues</h1>
      </div>

      <div className="flex-1 px-4 pb-32">
        {/* Admin banner */}
        {isAdmin && (
          <div className="glass-card rounded-xl p-3 mb-4 flex items-center gap-2">
            <Info
              className="w-4 h-4 text-primary flex-shrink-0"
              aria-hidden="true"
            />
            <p className="text-xs text-zinc-300">
              Showing all venues (admin view)
            </p>
          </div>
        )}

        {/* Location Prompt — only for non-admins who haven't yet allowed */}
        {!isAdmin && !location && !locationLoading && (
          <div className="glass-card rounded-xl p-4 mb-4">
            <div className="flex items-start gap-3">
              <MapPin
                className="w-5 h-5 text-primary flex-shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white mb-1">
                  {locationError ? "Location unavailable" : "Enable location"}
                </p>
                <p className="text-xs text-zinc-300 mb-3">
                  {locationError
                    ? locationError
                    : "We need your location to show Rhumba venues near you."}
                </p>
                {/* onClick calls requestLocation directly — synchronous user gesture
                    required for iOS Safari to show the permission prompt */}
                <button
                  type="button"
                  data-ocid="venues.allow_location_button"
                  onClick={requestLocation}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold btn-press"
                >
                  {locationError ? "Try Again" : "Allow Location"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Location loading indicator */}
        {!isAdmin && locationLoading && (
          <div className="glass-card rounded-xl p-4 mb-4 flex items-center gap-3">
            <Loader2
              className="w-4 h-4 text-primary animate-spin flex-shrink-0"
              aria-hidden="true"
            />
            <p className="text-xs text-zinc-300">
              Detecting your location… (trying GPS, then network)
            </p>
          </div>
        )}

        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <Loader2
              className="w-8 h-8 text-primary animate-spin"
              aria-hidden="true"
            />
          </div>
        )}

        {/* Error */}
        {isError && !isLoading && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <AlertCircle
              className="w-10 h-10 text-red-400 mb-3"
              aria-hidden="true"
            />
            <p className="text-white font-semibold mb-1">
              Failed to load venues
            </p>
            <p className="text-zinc-300 text-sm mb-4">
              Check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="min-h-[44px] px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm btn-press"
            >
              Retry
            </button>
          </div>
        )}

        {/* Venues */}
        {!isLoading && !isError && venues.length > 0 && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-zinc-400 mb-1">
              {venues.length} venue{venues.length !== 1 ? "s" : ""} found
            </p>
            {venues.map((venue) => (
              <VenueCard
                key={venue.id}
                venue={venue}
                onDetailsClick={() => onVenueDetail(venue.id)}
              />
            ))}
          </div>
        )}

        {/* Empty */}
        {!isLoading &&
          !isError &&
          venues.length === 0 &&
          (isAdmin || location) && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <MapPin
                className="w-12 h-12 text-zinc-500 mb-4"
                aria-hidden="true"
              />
              <p className="text-white font-semibold mb-2">
                {isAdmin ? "No venues found" : "No venues found nearby"}
              </p>
              <p className="text-zinc-300 text-sm">
                {isAdmin
                  ? "No venues have been submitted yet."
                  : "Try expanding your search area or check back later."}
              </p>
            </div>
          )}
      </div>
    </main>
  );
}
