import { useCallback, useEffect, useState } from "react";

export interface UserLocation {
  latitude: number;
  longitude: number;
  source: "gps" | "ip" | "manual";
  accuracy?: number;
}

export interface LocationState {
  location: UserLocation | null;
  isLoading: boolean;
  error: string | null;
  permissionState: "prompt" | "granted" | "denied" | "unavailable";
  hasAttempted: boolean;
}

const IP_GEOLOCATION_TIMEOUT = 2000;
const GPS_TIMEOUT = 2000;

export function useUserLocation() {
  const [state, setState] = useState<LocationState>({
    location: null,
    isLoading: false,
    error: null,
    permissionState: "prompt",
    hasAttempted: false,
  });

  const attemptIPGeolocation =
    useCallback(async (): Promise<UserLocation | null> => {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(
          () => controller.abort(),
          IP_GEOLOCATION_TIMEOUT,
        );

        const response = await fetch("https://ipapi.co/json/", {
          signal: controller.signal,
          cache: "no-cache",
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error("IP geolocation failed");
        }

        const data = await response.json();

        if (data.latitude && data.longitude) {
          return {
            latitude: data.latitude,
            longitude: data.longitude,
            source: "ip",
          };
        }

        return null;
      } catch (error) {
        console.warn("[Location] IP geolocation failed:", error);
        return null;
      }
    }, []);

  /**
   * requestLocation — MUST be called directly from a synchronous user-gesture
   * handler (e.g. button onClick) on iOS Safari.
   *
   * We call navigator.geolocation.getCurrentPosition synchronously inside this
   * function so the browser recognises it as gesture-initiated. The async IP
   * fallback only runs after GPS resolves (success or error).
   */
  const requestLocation = useCallback(() => {
    if (state.isLoading) return;

    if (!("geolocation" in navigator)) {
      // No GPS available — fall back to IP immediately
      setState((prev) => ({
        ...prev,
        isLoading: true,
        error: null,
        hasAttempted: true,
      }));
      attemptIPGeolocation().then((ipLocation) => {
        if (ipLocation) {
          setState({
            location: ipLocation,
            isLoading: false,
            error: null,
            permissionState: "granted",
            hasAttempted: true,
          });
        } else {
          setState({
            location: null,
            isLoading: false,
            error:
              "Unable to determine your location. Please check your connection and try again.",
            permissionState: "unavailable",
            hasAttempted: true,
          });
        }
      });
      return;
    }

    // Mark loading immediately (synchronous — before any await)
    setState((prev) => ({
      ...prev,
      isLoading: true,
      error: null,
      hasAttempted: true,
    }));

    // GPS timeout: if getCurrentPosition hasn't called back in GPS_TIMEOUT ms,
    // we cancel it via watchId and fall back to IP.
    let timedOut = false;
    let gpsDone = false;
    const fallbackTimer = setTimeout(() => {
      if (gpsDone) return;
      timedOut = true;
      console.warn("[Location] GPS timed out — falling back to IP");
      setState((prev) => ({ ...prev, error: null })); // keep loading
      attemptIPGeolocation().then((ipLocation) => {
        if (ipLocation) {
          setState({
            location: ipLocation,
            isLoading: false,
            error: null,
            permissionState: "denied",
            hasAttempted: true,
          });
        } else {
          setState({
            location: null,
            isLoading: false,
            error:
              "Unable to determine your location. Please enable location in browser settings.",
            permissionState: "unavailable",
            hasAttempted: true,
          });
        }
      });
    }, GPS_TIMEOUT);

    // Call getCurrentPosition SYNCHRONOUSLY here — required for iOS Safari
    // to recognise the user-gesture context and show the permission prompt.
    navigator.geolocation.getCurrentPosition(
      (position) => {
        gpsDone = true;
        clearTimeout(fallbackTimer);
        if (timedOut) return; // IP fallback already ran
        setState({
          location: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            source: "gps",
            accuracy: position.coords.accuracy,
          },
          isLoading: false,
          error: null,
          permissionState: "granted",
          hasAttempted: true,
        });
      },
      (err) => {
        gpsDone = true;
        clearTimeout(fallbackTimer);
        if (timedOut) return; // IP fallback already ran
        console.warn("[Location] GPS denied/unavailable:", err.message);

        const isDenied = err.code === 1; // GeolocationPositionError.PERMISSION_DENIED
        if (isDenied) {
          // Permission explicitly denied — tell the user; also try IP
          setState((prev) => ({ ...prev, error: null }));
          attemptIPGeolocation().then((ipLocation) => {
            if (ipLocation) {
              setState({
                location: ipLocation,
                isLoading: false,
                error: null,
                permissionState: "denied",
                hasAttempted: true,
              });
            } else {
              setState({
                location: null,
                isLoading: false,
                error:
                  "Location access denied — please enable location in your browser settings.",
                permissionState: "denied",
                hasAttempted: true,
              });
            }
          });
        } else {
          // Position unavailable or timeout from the API itself — try IP
          attemptIPGeolocation().then((ipLocation) => {
            if (ipLocation) {
              setState({
                location: ipLocation,
                isLoading: false,
                error: null,
                permissionState: "granted",
                hasAttempted: true,
              });
            } else {
              setState({
                location: null,
                isLoading: false,
                error: "Unable to determine your location. Please try again.",
                permissionState: "unavailable",
                hasAttempted: true,
              });
            }
          });
        }
      },
      {
        timeout: GPS_TIMEOUT,
        maximumAge: 300000, // 5 minutes
        enableHighAccuracy: false,
      },
    );
  }, [state.isLoading, attemptIPGeolocation]);

  const retry = useCallback(() => {
    setState({
      location: null,
      isLoading: false,
      error: null,
      permissionState: "prompt",
      hasAttempted: false,
    });
  }, []);

  return {
    ...state,
    requestLocation,
    retry,
  };
}
