import {
  AlertTriangle,
  CheckCircle,
  ChevronLeft,
  Loader2,
  Send,
} from "lucide-react";
import type React from "react";
import { useState } from "react";
import {
  type VenueSubmission,
  useMySubmissionCount,
  useSubmitVenue,
} from "../hooks/useVenueQueries";

interface VenueSubmitScreenProps {
  onBack: () => void;
}

const AMENITY_OPTIONS = [
  "Parking",
  "Outdoor Seating",
  "Live Music",
  "Dance Floor",
  "Bar",
  "Restaurant",
  "Private Events",
  "Wheelchair Accessible",
];

export default function VenueSubmitScreen({ onBack }: VenueSubmitScreenProps) {
  const { mutate: submitVenue, isPending, isSuccess } = useSubmitVenue();
  const { data: submissionCount, isLoading: isCountLoading } =
    useMySubmissionCount();

  const SUBMISSION_LIMIT = 5;
  const usedCount = submissionCount ?? 0;
  const limitReached = !isCountLoading && usedCount >= SUBMISSION_LIMIT;

  const [form, setForm] = useState({
    name: "",
    description: "",
    street: "",
    city: "",
    state: "",
    country: "US",
    phone: "",
    website: "",
    hours: "",
    genre: "Rhumba",
    venueType: "bar",
    isFamilyFriendly: false,
    amenities: [] as string[],
    coverCharge: "",
    eventSchedule: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const next: Record<string, string> = {};

    if (!form.name.trim()) {
      next.name = "Name is required.";
    } else if (form.name.length > 256) {
      next.name = "Name must be under 256 characters.";
    }

    if (form.description.length > 2000) {
      next.description = "Description must be under 2000 characters.";
    }

    if (form.phone && !/^[\d\s\-\+\(\)]{0,20}$/.test(form.phone)) {
      next.phone = "Invalid phone number.";
    }

    if (form.website && !/^https?:\/\//i.test(form.website)) {
      next.website = "Website must start with http:// or https://";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleAmenityToggle = (amenity: string) => {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(amenity)
        ? prev.amenities.filter((a) => a !== amenity)
        : [...prev.amenities, amenity],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const submission: VenueSubmission = {
      name: form.name,
      description: form.description,
      street: form.street,
      city: form.city,
      state: form.state,
      country: form.country,
      latitude: 0,
      longitude: 0,
      contactInfo: form.phone,
      phoneNumber: form.phone,
      website: form.website,
      hoursOfOperation: form.hours,
      venueType: form.venueType,
      musicGenre: form.genre,
      amenities: form.amenities,
      photoUrls: [],
      eventSchedule: form.eventSchedule,
      coverCharge: form.coverCharge,
    };
    submitVenue(submission);
  };

  if (isSuccess) {
    return (
      <main className="flex flex-col items-center justify-center min-h-screen px-4 text-center">
        <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mb-4">
          <CheckCircle className="w-8 h-8 text-primary" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">
          Venue Submitted!
        </h2>
        <p className="text-muted-foreground text-sm mb-6">
          Your venue has been submitted for review. We'll approve it shortly.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm btn-press"
        >
          Go Back
        </button>
      </main>
    );
  }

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
        <h1 className="text-xl font-bold text-foreground">Submit a Venue</h1>
      </div>

      {/* Submission Count Banner */}
      {!isCountLoading && (
        <div className="px-4 pb-2">
          {limitReached ? (
            <div
              className="flex items-start gap-3 rounded-xl px-4 py-3 bg-red-950/70 border border-red-500/60"
              role="alert"
              data-ocid="venue_submit.limit_banner"
            >
              <AlertTriangle
                className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold text-red-300">
                  Submission Limit Reached
                </p>
                <p className="text-xs text-red-200 mt-0.5">
                  You have reached your venue submission limit (5 of 5). No
                  further submissions are allowed.
                </p>
              </div>
            </div>
          ) : (
            <div
              className="rounded-xl px-4 py-3 bg-black/40 border border-white/10"
              data-ocid="venue_submit.count_banner"
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`text-xs font-bold uppercase tracking-wide ${
                    usedCount >= 3 ? "text-amber-300" : "text-emerald-400"
                  }`}
                >
                  {usedCount} of {SUBMISSION_LIMIT} submissions used
                </span>
                <span
                  className={`text-xs font-semibold ${
                    usedCount >= 3 ? "text-amber-200" : "text-emerald-300"
                  }`}
                >
                  {SUBMISSION_LIMIT - usedCount} remaining
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    usedCount >= 3 ? "bg-amber-400" : "bg-emerald-500"
                  }`}
                  style={{ width: `${(usedCount / SUBMISSION_LIMIT) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex-1 px-4 pb-32 space-y-5">
        {/* Venue Name */}
        <div>
          <label
            htmlFor="venue-name"
            className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5"
          >
            Venue Name *
          </label>
          <input
            id="venue-name"
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g. Club Rhumba"
            className="w-full h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={limitReached}
          />
          {errors.name && (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.name}
            </p>
          )}
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="venue-desc"
            className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5"
          >
            Description
          </label>
          <textarea
            id="venue-desc"
            value={form.description}
            onChange={(e) =>
              setForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="Describe the venue..."
            rows={3}
            className="w-full px-3 py-2 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            disabled={limitReached}
          />
          {errors.description && (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.description}
            </p>
          )}
        </div>

        {/* Address */}
        <div>
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">
            Address *
          </p>
          <div className="space-y-2">
            <input
              type="text"
              required
              value={form.street}
              onChange={(e) =>
                setForm((p) => ({ ...p, street: e.target.value }))
              }
              placeholder="Street address"
              className="w-full h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              disabled={limitReached}
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) =>
                  setForm((p) => ({ ...p, city: e.target.value }))
                }
                placeholder="City"
                className="flex-1 h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                disabled={limitReached}
              />
              <input
                type="text"
                required
                value={form.state}
                onChange={(e) =>
                  setForm((p) => ({ ...p, state: e.target.value }))
                }
                placeholder="State"
                className="w-20 h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                disabled={limitReached}
              />
            </div>
          </div>
        </div>

        {/* Phone */}
        <div>
          <label
            htmlFor="venue-phone"
            className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5"
          >
            Phone Number
          </label>
          <input
            id="venue-phone"
            type="tel"
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            placeholder="+1 (555) 000-0000"
            className="w-full h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={limitReached}
          />
          {errors.phone && (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.phone}
            </p>
          )}
        </div>

        {/* Website */}
        <div>
          <label
            htmlFor="venue-website"
            className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5"
          >
            Website
          </label>
          <input
            id="venue-website"
            type="url"
            value={form.website}
            onChange={(e) =>
              setForm((p) => ({ ...p, website: e.target.value }))
            }
            placeholder="https://..."
            className="w-full h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={limitReached}
          />
          {errors.website && (
            <p className="mt-1 text-xs text-destructive" role="alert">
              {errors.website}
            </p>
          )}
        </div>

        {/* Hours */}
        <div>
          <label
            htmlFor="venue-hours"
            className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5"
          >
            Hours of Operation
          </label>
          <input
            id="venue-hours"
            type="text"
            value={form.hours}
            onChange={(e) => setForm((p) => ({ ...p, hours: e.target.value }))}
            placeholder="e.g. Mon-Fri 6pm-2am"
            className="w-full h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={limitReached}
          />
        </div>

        {/* Music Genre */}
        <div>
          <label
            htmlFor="venue-genre"
            className="block text-xs font-bold text-muted-foreground uppercase tracking-wide mb-1.5"
          >
            Music Genre
          </label>
          <input
            id="venue-genre"
            type="text"
            value={form.genre}
            onChange={(e) => setForm((p) => ({ ...p, genre: e.target.value }))}
            placeholder="e.g. Rhumba, Soukous"
            className="w-full h-11 px-3 rounded-lg bg-secondary border border-border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={limitReached}
          />
        </div>

        {/* Amenities */}
        <div>
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">
            Amenities
          </p>
          <div className="flex flex-wrap gap-2">
            {AMENITY_OPTIONS.map((amenity) => {
              const selected = form.amenities.includes(amenity);
              return (
                <button
                  type="button"
                  key={amenity}
                  onClick={() => !limitReached && handleAmenityToggle(amenity)}
                  disabled={limitReached}
                  className={`min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 btn-press ${
                    selected
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  } ${limitReached ? "opacity-50 cursor-not-allowed" : ""}`}
                  aria-pressed={selected}
                >
                  {amenity}
                </button>
              );
            })}
          </div>
        </div>

        {/* Family Friendly Toggle */}
        <div className="flex items-center gap-3 min-h-[44px]">
          <button
            type="button"
            onClick={() =>
              !limitReached &&
              setForm((p) => ({ ...p, isFamilyFriendly: !p.isFamilyFriendly }))
            }
            className={`w-12 h-6 rounded-full transition-all duration-200 relative flex-shrink-0 ${
              form.isFamilyFriendly ? "bg-primary" : "bg-secondary"
            } ${limitReached ? "opacity-50 cursor-not-allowed" : ""}`}
            role="switch"
            aria-checked={form.isFamilyFriendly}
            aria-label="Family friendly"
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all duration-200 ${
                form.isFamilyFriendly ? "left-6" : "left-0.5"
              }`}
            />
          </button>
          <span className="text-sm text-foreground">Family Friendly</span>
        </div>

        {/* Submit */}
        {!limitReached && (
          <button
            type="submit"
            disabled={isPending}
            className="w-full flex items-center justify-center gap-2 min-h-[52px] rounded-xl bg-primary text-primary-foreground font-bold text-sm transition-all duration-200 btn-press disabled:opacity-50 disabled:cursor-not-allowed"
            data-ocid="venue_submit.submit_button"
          >
            {isPending ? (
              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
            ) : (
              <>
                <Send className="w-4 h-4" aria-hidden="true" />
                Submit Venue
              </>
            )}
          </button>
        )}
      </form>
    </main>
  );
}
