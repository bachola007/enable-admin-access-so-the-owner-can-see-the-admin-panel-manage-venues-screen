/**
 * Venue type — mirrors the backend Motoko Venue type.
 *
 * This file exists because backend.d.ts is auto-generated and may not include
 * Venue when the backend build hasn't run. Components and hooks import from
 * here instead of from "../backend" so that the type is always available.
 */

export interface VenueAddress {
  street: string;
  city: string;
  state: string;
  country: string;
  postal_code: string | null;
  latitude: number;
  longitude: number;
}

export interface Venue {
  id: string;
  name: string;
  description: string;
  address: VenueAddress;
  contact_info: string;
  music_genre: string;
  is_family_friendly: boolean;
  rating: number;
  hours_of_operation: string;
  amenities: string[];
  website: string;
  submitted_by: string;
  date_submitted: bigint;
  last_modified: bigint;
  coordinator: string;
  venue_type: string;
  venue_status: string;
  amenities_string: string;
  approved: boolean;
  rejected: boolean;
  latitude: string;
  longitude: string;
  ac_logo: string;
  map_url: string;
  ven_map_url: string;
  phone_number: string;
  dancing: string;
  weekly_events: string;
  cover_charge: string;
  group_discount: string;
  highlight_quote: string;
  event_calendar: string;
  drink_discounts: string;
  kitchen: string;
}
