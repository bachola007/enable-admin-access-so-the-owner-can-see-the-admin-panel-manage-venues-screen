import { ChevronRight, MapPin, Navigation, Phone } from "lucide-react";
import type { Venue } from "../../types/Venue";
import { buildDirectionsLink, buildPhoneLink } from "./venueLinks";

interface VenueCardProps {
  venue: Venue;
  /** Distance in kilometers from the user — converted to miles for display. */
  distanceKm?: number;
  onDetailsClick?: () => void;
}

/** Convert kilometers to a compact miles label. */
function formatDistance(km: number): string {
  const miles = km * 0.621371;
  return miles < 10 ? `${miles.toFixed(1)} mi` : `${Math.round(miles)} mi`;
}

/**
 * VenueCard — compact venue summary used in the venues list grid.
 *
 * Layout: name + distance badge → address → description (clamped) →
 * Call / Directions / Details action row. Phone + directions links open
 * native handlers; Details invokes the parent's navigation callback.
 */
export default function VenueCard({
  venue,
  distanceKm,
  onDetailsClick,
}: VenueCardProps) {
  const phoneLink = buildPhoneLink(venue.phone_number);
  const directionsLink = buildDirectionsLink(venue.address);

  return (
    <article className="glass-card rounded-xl overflow-hidden">
      <div className="p-4">
        {/* Header: name + distance */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-bold text-foreground leading-tight">
              {venue.name}
            </h3>
            {distanceKm !== undefined && (
              <span className="text-xs text-primary font-medium">
                {formatDistance(distanceKm)}
              </span>
            )}
          </div>
          {venue.ac_logo && (
            <img
              src={venue.ac_logo}
              alt={`${venue.name} logo`}
              className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          )}
        </div>

        {/* Address */}
        <div className="flex items-start gap-1.5 mb-2">
          <MapPin
            className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-xs text-muted-foreground leading-snug">
            {venue.address?.street ?? ""}, {venue.address?.city ?? ""},{" "}
            {venue.address?.state ?? ""}
          </p>
        </div>

        {/* Description */}
        {venue.description && (
          <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
            {venue.description}
          </p>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2">
          {phoneLink && (
            <a
              href={phoneLink}
              className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors btn-press"
              aria-label={`Call ${venue.name}`}
            >
              <Phone
                className="w-4 h-4 text-primary flex-shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs font-medium text-foreground">Call</span>
            </a>
          )}
          <a
            href={directionsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-secondary hover:bg-secondary/80 transition-colors btn-press"
            aria-label={`Get directions to ${venue.name}`}
          >
            <Navigation
              className="w-4 h-4 text-primary flex-shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-foreground">
              Directions
            </span>
          </a>
          {onDetailsClick && (
            <button
              type="button"
              onClick={onDetailsClick}
              className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-primary/20 hover:bg-primary/30 transition-colors btn-press"
              aria-label={`View details for ${venue.name}`}
            >
              <span className="text-xs font-medium text-primary">Details</span>
              <ChevronRight
                className="w-3.5 h-3.5 text-primary flex-shrink-0"
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
