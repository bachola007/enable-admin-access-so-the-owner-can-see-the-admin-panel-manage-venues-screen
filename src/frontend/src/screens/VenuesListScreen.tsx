import { AlertCircle, ChevronLeft, Info, Loader2, MapPin } from "lucide-react";
import VenueCard from "../components/venues/VenueCard";
import { useAdminRole } from "../hooks/useAdminRole";
import { useUserLocation } from "../hooks/useUserLocation";
import { useAllVenues, useNearbyVenues } from "../hooks/useVenueQueries";

interface VenuesListScreenProps {
  onBack: () => void;
  onVenueDetail: (venueId: string) => void;
}

/**
 * VenuesListScreen — venue discovery view.
 *
 * Non-admin users see venues within a 25-mile radius of their location;
 * the screen prompts for geolocation permission and falls back gracefully
 * when GPS is unavailable. Admin users see every venue (pending + approved)
 * via `useAllVenues`, with an identifying banner.
 */
export default function VenuesListScreen({
  onBack,
  onVenueDetail,
}: VenuesListScreenProps) {
  const { isAdmin, isLoading: isAdminLoading } = useAdminRole();

  const {
    location,
    isLoading: locationLoading,
    error: locationError,
    requestLocation,
  } = useUserLocation();

  // Non-admin: nearby venues within 25 miles (only enabled once we have coords)
  const nearbyQuery = useNearbyVenues(
    location?.latitude ?? null,
    location?.longitude ?? null,
    25,
  );

  // Admin: every venue regardless of location
  const allQuery = useAllVenues(isAdmin);

  const {
    data: venues = [],
    isLoading: venuesLoading,
    isError,
    refetch,
  } = isAdmin ? allQuery : nearbyQuery;

  // Hold the loading state until the backend admin check resolves so the
  // venues query decision (admin → all venues, non-admin → nearby) is not made
  // prematurely while `isAdmin` is still its default `false`.
  const isLoading =
    isAdminLoading || (!isAdmin && locationLoading) || venuesLoading;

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
          <ChevronLeft className="w-5 h-5 text-foreground" aria-hidden="true" />
        </button>
        <h1 className="text-xl font-bold text-foreground">Rhumba Venues</h1>
      </div>

      <div className="flex-1 px-4 pb-32">
        {/* Admin banner */}
        {isAdmin && (
          <div className="glass-card rounded-xl p-3 mb-4 flex items-center gap-2">
            <Info
              className="w-4 h-4 text-primary flex-shrink-0"
              aria-hidden="true"
            />
            <p className="text-xs text-muted-foreground">
              Showing all venues (admin view)
            </p>
          </div>
        )}

        {/* Location prompt — non-admins without a location yet */}
        {!isAdmin && !location && !locationLoading && (
          <div className="glass-card rounded-xl p-4 mb-4">
            <div className="flex items-start gap-3">
              <MapPin
                className="w-5 h-5 text-primary flex-shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground mb-1">
                  {locationError ? "Location unavailable" : "Enable location"}
                </p>
                <p className="text-xs text-muted-foreground mb-3">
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
            <p className="text-xs text-muted-foreground">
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
          <div
            className="flex flex-col items-center justify-center py-12 text-center"
            data-ocid="venues.error_state"
          >
            <AlertCircle
              className="w-10 h-10 text-destructive mb-3"
              aria-hidden="true"
            />
            <p className="text-foreground font-semibold mb-1">
              Failed to load venues
            </p>
            <p className="text-muted-foreground text-sm mb-4">
              Check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              data-ocid="venues.retry_button"
              className="min-h-[44px] px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm btn-press"
            >
              Retry
            </button>
          </div>
        )}

        {/* Venues */}
        {!isLoading && !isError && venues.length > 0 && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted-foreground mb-1">
              {venues.length} venue{venues.length !== 1 ? "s" : ""} found
            </p>
            {venues.map((venue, idx) => (
              <div key={venue.id} data-ocid={`venues.item.${idx + 1}`}>
                <VenueCard
                  venue={venue}
                  onDetailsClick={() => onVenueDetail(venue.id)}
                />
              </div>
            ))}
          </div>
        )}

        {/* Empty */}
        {!isLoading &&
          !isError &&
          venues.length === 0 &&
          (isAdmin || location) && (
            <div
              className="flex flex-col items-center justify-center py-16 text-center"
              data-ocid="venues.empty_state"
            >
              <MapPin
                className="w-12 h-12 text-muted-foreground mb-4"
                aria-hidden="true"
              />
              <p className="text-foreground font-semibold mb-2">
                {isAdmin ? "No venues found" : "No venues found nearby"}
              </p>
              <p className="text-muted-foreground text-sm">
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
