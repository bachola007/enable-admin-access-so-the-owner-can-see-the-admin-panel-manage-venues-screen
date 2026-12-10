import {
  Calendar,
  ChevronLeft,
  Clock,
  Globe,
  Loader2,
  MapPin,
  Music,
  Navigation,
  Phone,
  Star,
  Users,
} from "lucide-react";
import React from "react";
import {
  buildDirectionsLink,
  buildPhoneLink,
} from "../components/venues/venueLinks";
import { useVenueById } from "../hooks/useVenueQueries";

interface VenueDetailScreenProps {
  venueId: string;
  onBack: () => void;
}

export default function VenueDetailScreen({
  venueId,
  onBack,
}: VenueDetailScreenProps) {
  const { data: venue, isLoading, error } = useVenueById(venueId);

  if (isLoading) {
    return (
      <main className="flex items-center justify-center min-h-screen">
        <Loader2
          className="w-8 h-8 text-primary animate-spin"
          aria-hidden="true"
        />
      </main>
    );
  }

  if (error || !venue) {
    return (
      <main className="flex flex-col items-center justify-center min-h-screen px-4 text-center">
        <p className="text-foreground font-semibold mb-4">Venue not found.</p>
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-6 rounded-xl bg-secondary text-foreground font-semibold text-sm btn-press"
        >
          Go Back
        </button>
      </main>
    );
  }

  const phoneLink = buildPhoneLink(venue.phone_number);
  const directionsLink = buildDirectionsLink(venue.address);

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
        <h1 className="text-lg font-bold text-foreground flex-1 min-w-0 truncate">
          Venue Details
        </h1>
      </div>

      <div className="flex-1 px-4 pb-32 space-y-4">
        {/* Venue Header Card */}
        <div className="glass-card rounded-xl p-4">
          <div className="flex items-start gap-3 mb-3">
            {venue.ac_logo ? (
              <img
                src={venue.ac_logo}
                alt={`${venue.name} logo`}
                className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-primary/20 flex items-center justify-center flex-shrink-0">
                <Music className="w-8 h-8 text-primary" aria-hidden="true" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-bold text-foreground leading-tight mb-1">
                {venue.name}
              </h2>
              {venue.rating > 0 && (
                <div className="flex items-center gap-1">
                  <Star
                    className="w-3.5 h-3.5 text-primary fill-current"
                    aria-hidden="true"
                  />
                  <span className="text-sm text-muted-foreground">
                    {venue.rating.toFixed(1)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Address */}
          <div className="flex items-start gap-2 mb-2">
            <MapPin
              className="w-4 h-4 text-primary flex-shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-sm text-muted-foreground">
              {venue.address.street}, {venue.address.city},{" "}
              {venue.address.state}
              {venue.address.postal_code && ` ${venue.address.postal_code}`}
            </p>
          </div>

          {/* Phone */}
          {venue.phone_number && (
            <div className="flex items-center gap-2">
              <Phone
                className="w-4 h-4 text-primary flex-shrink-0"
                aria-hidden="true"
              />
              <span className="text-sm text-muted-foreground">
                {venue.phone_number}
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          {phoneLink && (
            <a
              href={phoneLink}
              className="flex-1 flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-secondary hover:bg-secondary/80 transition-colors btn-press"
              aria-label={`Call ${venue.name}`}
            >
              <Phone className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="text-sm font-semibold text-foreground">
                Call
              </span>
            </a>
          )}
          <a
            href={directionsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-secondary hover:bg-secondary/80 transition-colors btn-press"
            aria-label={`Get directions to ${venue.name}`}
          >
            <Navigation className="w-4 h-4 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold text-foreground">
              Directions
            </span>
          </a>
          {venue.website && (
            <a
              href={venue.website}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-secondary hover:bg-secondary/80 transition-colors btn-press"
              aria-label={`Visit ${venue.name} website`}
            >
              <Globe className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="text-sm font-semibold text-foreground">
                Website
              </span>
            </a>
          )}
        </div>

        {/* Description */}
        {venue.description && (
          <div className="glass-card rounded-xl p-4">
            <h3 className="text-sm font-semibold text-foreground mb-2">
              About
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {venue.description}
            </p>
          </div>
        )}

        {/* Hours */}
        {venue.hours_of_operation && (
          <div className="glass-card rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-foreground">Hours</h3>
            </div>
            <p className="text-sm text-muted-foreground whitespace-pre-line">
              {venue.hours_of_operation}
            </p>
          </div>
        )}

        {/* Music & Amenities */}
        {(venue.music_genre || venue.amenities_string) && (
          <div className="glass-card rounded-xl p-4">
            {venue.music_genre && (
              <div className="flex items-center gap-2 mb-2">
                <Music className="w-4 h-4 text-primary" aria-hidden="true" />
                <span className="text-sm text-foreground">
                  {venue.music_genre}
                </span>
              </div>
            )}
            {venue.is_family_friendly && (
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-primary" aria-hidden="true" />
                <span className="text-sm text-muted-foreground">
                  Family Friendly
                </span>
              </div>
            )}
            {venue.amenities_string && (
              <p className="text-xs text-muted-foreground mt-2">
                {venue.amenities_string}
              </p>
            )}
          </div>
        )}

        {/* Weekly Events */}
        {venue.weekly_events && (
          <div className="glass-card rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-foreground">
                Weekly Events
              </h3>
            </div>
            <p className="text-sm text-muted-foreground">
              {venue.weekly_events}
            </p>
          </div>
        )}

        {/* Highlight Quote */}
        {venue.highlight_quote && (
          <div className="glass-card rounded-xl p-4 border-l-4 border-primary">
            <p className="text-sm text-secondary-foreground italic">
              "{venue.highlight_quote}"
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
