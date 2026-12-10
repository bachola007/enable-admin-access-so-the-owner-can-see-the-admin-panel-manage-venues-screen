/**
 * venueLinks — URL builders for venue contact + directions actions.
 *
 * `buildPhoneLink` strips non-digits and returns a `tel:` URI so mobile
 * browsers launch the dialer directly.
 *
 * `buildDirectionsLink` prefers precise latitude/longitude coordinates
 * (Google Maps `destination=lat,lng`) and falls back to a geocoded address
 * string when coordinates are missing or zero.
 */

export interface VenueDirectionsAddress {
  street: string;
  city: string;
  state: string;
  latitude?: number;
  longitude?: number;
}

/**
 * Build a `tel:` link from a raw phone number string. Non-digit characters
 * are stripped so formats like "+1 (555) 123-4567" become "tel:15551234567".
 * Returns an empty string when the input is null/undefined or has no digits.
 */
export function buildPhoneLink(phoneNumber: string | null | undefined): string {
  if (!phoneNumber) return "";
  const cleaned = phoneNumber.replace(/[^\d]/g, "");
  if (!cleaned) return "";
  return `tel:${cleaned}`;
}

/**
 * Build a Google Maps directions link. Coordinates are preferred for
 * accuracy; otherwise the street/city/state string is geocoded by Google.
 * Returns an empty string when the address is null/undefined.
 */
export function buildDirectionsLink(
  address: VenueDirectionsAddress | null | undefined,
): string {
  if (!address) return "";

  const hasCoords =
    typeof address.latitude === "number" &&
    typeof address.longitude === "number" &&
    address.latitude !== 0 &&
    address.longitude !== 0;

  if (hasCoords) {
    return `https://www.google.com/maps/dir/?api=1&destination=${address.latitude},${address.longitude}`;
  }

  const addressString = `${address.street ?? ""}, ${address.city ?? ""}, ${address.state ?? ""}`;
  const encoded = encodeURIComponent(addressString);
  return `https://www.google.com/maps/dir/?api=1&destination=${encoded}`;
}
