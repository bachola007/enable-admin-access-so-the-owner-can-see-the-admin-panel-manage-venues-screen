// TypeScript interfaces for AzuraCast Schedule API

// AzuraCast /schedule endpoint response item
export interface AzuraCastScheduleItem {
  id: number;
  type: string; // e.g. 'playlist', 'streamer'
  name: string;
  title: string;
  description: string;
  start_timestamp: number; // Unix epoch in seconds
  end_timestamp: number; // Unix epoch in seconds
  start: string; // ISO 8601 datetime string
  end: string; // ISO 8601 datetime string
  is_now: boolean;
}

// Legacy playlist types (kept for reference, no longer used for schedule parsing)
export interface PlaylistScheduleItem {
  id: number;
  playlist_id: number;
  start_time: number;
  end_time: number;
  start_date?: string;
  end_date?: string;
  days: number[];
  loop_once?: boolean;
}

export interface Playlist {
  id: number;
  name: string;
  type: string;
  source: string;
  order: string;
  remote_url?: string;
  remote_type?: string;
  remote_buffer?: number;
  is_enabled: boolean;
  is_jingle: boolean;
  play_per_songs?: number;
  play_per_minutes?: number;
  play_per_hour_minute?: number;
  weight: number;
  include_in_requests: boolean;
  include_in_on_demand: boolean;
  backend_options?: string;
  avoid_duplicates: boolean;
  schedule_items: PlaylistScheduleItem[];
}

export interface PlaylistScheduleResponse {
  playlists?: Playlist[];
}

// Internal show representation for UI
export interface Show {
  id: string;
  title: string;
  description: string;
  genres: string[];
  day: string;
  dayNumber: number; // 0=Sunday, 1=Monday, ..., 6=Saturday
  time: string;
  startTime: Date;
  endTime: Date;
  image: string;
  playlistId: number;
  scheduleItemId: number;
  isRecurring: boolean;
  isLive: boolean;
  // Future-ready fields
  hostName?: string;
  hostBio?: string;
  hostImageUrl?: string;
  showImageUrl?: string;
  isFavorite?: boolean;
  isSponsored?: boolean;
  detailPageUrl?: string;
  notificationEnabled?: boolean;
}

export interface GroupedShows {
  [day: string]: Show[];
}

export type ShowTimeState = "past" | "live" | "upcoming";
