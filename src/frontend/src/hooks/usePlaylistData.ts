import { useEffect, useState } from "react";

interface PlaylistData {
  [key: string]: any;
}

interface UsePlaylistDataReturn {
  data: PlaylistData | null;
  loading: boolean;
  error: Error | null;
}

/**
 * Custom React hook to fetch playlist data from /api/schedule
 *
 * Features:
 * - Fetches data on component mount using useEffect
 * - Manages loading, error, and data states
 * - Graceful error handling that doesn't crash the app
 * - Clean error logging for debugging
 * - Reusable across multiple components
 *
 * @returns {UsePlaylistDataReturn} Object containing data, loading, and error states
 */
export function usePlaylistData(): UsePlaylistDataReturn {
  const [data, setData] = useState<PlaylistData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    // Reset error state at the start of each fetch
    setError(null);
    setLoading(true);

    const fetchPlaylistData = async () => {
      try {
        console.log(
          "[usePlaylistData] Fetching playlist data from /api/schedule...",
        );

        const response = await fetch("/api/schedule", {
          method: "GET",
          headers: {
            Accept: "application/json",
          },
        });

        if (!response.ok) {
          throw new Error(
            `Failed to fetch playlist data: ${response.status} ${response.statusText}`,
          );
        }

        const jsonData = await response.json();
        console.log("[usePlaylistData] Successfully fetched playlist data:", {
          dataType: typeof jsonData,
          isArray: Array.isArray(jsonData),
          keys:
            jsonData && typeof jsonData === "object"
              ? Object.keys(jsonData)
              : [],
        });

        setData(jsonData);
        setError(null);
      } catch (err) {
        const errorObj = err instanceof Error ? err : new Error(String(err));
        console.error(
          "[usePlaylistData] Failed to fetch playlist data from /api/schedule:",
          {
            message: errorObj.message,
            name: errorObj.name,
            stack: errorObj.stack,
          },
        );
        setError(errorObj);
        setData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchPlaylistData();
  }, []); // Empty dependency array - runs once on mount

  return {
    data,
    loading,
    error,
  };
}
