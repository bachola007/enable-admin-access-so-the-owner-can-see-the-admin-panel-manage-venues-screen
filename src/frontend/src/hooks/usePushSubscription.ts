import { useCallback, useEffect, useState } from "react";
import { useActor } from "./useActor";
import { useInternetIdentity } from "./useInternetIdentity";
import { useServiceWorkerRegistration } from "./useServiceWorkerRegistration";

interface PushSubscriptionState {
  isSubscribed: boolean;
  isSubscribing: boolean;
  isDisabling: boolean;
  error: string | null;
  subscription: PushSubscription | null;
  diagnostics: {
    swReady: boolean;
    permission: NotificationPermission;
    hasSubscription: boolean;
  } | null;
}

export function usePushSubscription() {
  const { identity, isAuthenticated } = useInternetIdentity();
  // Pass the logged-in identity into useActor() so backend calls
  // (storePushSubscription / setPushEnabled / getPushSubscriptionState) run as
  // the caller, not as an anonymous actor. This mirrors useAdminRole().
  const { actor } = useActor(isAuthenticated ? identity : undefined);
  const { registration, isReady } = useServiceWorkerRegistration();
  const [state, setState] = useState<PushSubscriptionState>({
    isSubscribed: false,
    isSubscribing: false,
    isDisabling: false,
    error: null,
    subscription: null,
    diagnostics: null,
  });

  const isSupported =
    "PushManager" in window &&
    "serviceWorker" in navigator &&
    "Notification" in window;

  // Check existing subscription on load
  useEffect(() => {
    if (!isSupported || !isReady || !registration) return;

    const checkExistingSubscription = async () => {
      try {
        const existingSubscription =
          await registration.pushManager.getSubscription();
        const permission = Notification.permission;

        // The backend is authoritative for whether THIS user has an active
        // subscription. getPushSubscriptionState() reflects the caller's own
        // subscription (not the global getPushEnabled() flag), so one user's
        // enable/disable never affects another user's UI. Only query the
        // backend when the user is logged in — anonymous callers would trap.
        let backendSubscribed = false;
        if (actor && isAuthenticated) {
          try {
            backendSubscribed = await actor.getPushSubscriptionState();
          } catch {
            // ignore — fall back to local subscription state
          }
        }

        setState((prev) => ({
          ...prev,
          isSubscribed:
            !!existingSubscription &&
            permission === "granted" &&
            backendSubscribed,
          subscription: existingSubscription,
          diagnostics: {
            swReady: isReady,
            permission,
            hasSubscription: !!existingSubscription,
          },
        }));

        console.log("[Push] Existing subscription check:", {
          hasSubscription: !!existingSubscription,
          permission,
          backendSubscribed,
        });
      } catch (error) {
        console.warn("[Push] Failed to check existing subscription:", error);
        setState((prev) => ({
          ...prev,
          diagnostics: {
            swReady: isReady,
            permission: Notification.permission,
            hasSubscription: false,
          },
        }));
      }
    };

    checkExistingSubscription();
  }, [isSupported, isReady, registration, actor, isAuthenticated]);

  const subscribe = useCallback(async () => {
    if (!isSupported) {
      setState((prev) => ({
        ...prev,
        error: "Push notifications are not supported in this browser",
      }));
      return false;
    }

    if (!isReady || !registration) {
      setState((prev) => ({
        ...prev,
        error: "Service Worker not ready. Please try again.",
      }));
      return false;
    }

    if (!actor) {
      setState((prev) => ({
        ...prev,
        error: "Backend connection not available. Please log in and try again.",
      }));
      return false;
    }

    if (!isAuthenticated) {
      setState((prev) => ({
        ...prev,
        error:
          "You must be logged in to enable track notifications. Please sign in with Internet Identity first.",
      }));
      return false;
    }

    setState((prev) => ({ ...prev, isSubscribing: true, error: null }));

    try {
      // Request notification permission
      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        setState({
          isSubscribed: false,
          isSubscribing: false,
          isDisabling: false,
          error:
            "Notification permission denied. Please enable notifications in your browser settings.",
          subscription: null,
          diagnostics: {
            swReady: isReady,
            permission,
            hasSubscription: false,
          },
        });
        return false;
      }

      // Fetch the public VAPID key from the backend — never hardcode it.
      const vapidPublicKey = await actor.getVapidPublicKey();
      if (!vapidPublicKey) {
        throw new Error(
          "The backend did not return a VAPID public key. Please try again.",
        );
      }

      // Check for existing subscription
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        // Create new subscription using the backend-provided public VAPID key
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            vapidPublicKey,
          ) as BufferSource,
        });

        console.log("[Push] New subscription created");
      } else {
        console.log("[Push] Using existing subscription");
      }

      // Extract subscription details
      const subscriptionJSON = subscription.toJSON();
      const endpoint = subscriptionJSON.endpoint || "";
      const keys = subscriptionJSON.keys || {};
      const auth = keys.auth || "";
      const p256dh = keys.p256dh || "";

      if (!endpoint || !auth || !p256dh) {
        throw new Error("Invalid subscription data");
      }

      // Store subscription in backend and mark notifications enabled
      try {
        await actor.storePushSubscription(endpoint, auth, p256dh);
        await actor.setPushEnabled(true);
        console.log("[Push] Subscription stored in backend");
      } catch (backendError: any) {
        // Handle authorization errors gracefully
        if (backendError.message?.includes("Unauthorized")) {
          throw new Error(
            "You must be logged in to enable push notifications. Please log in and try again.",
          );
        }
        throw backendError;
      }

      setState({
        isSubscribed: true,
        isSubscribing: false,
        isDisabling: false,
        error: null,
        subscription,
        diagnostics: {
          swReady: isReady,
          permission,
          hasSubscription: true,
        },
      });

      return true;
    } catch (error: any) {
      console.error("[Push] Subscription failed:", error);
      setState((prev) => ({
        ...prev,
        isSubscribed: false,
        isSubscribing: false,
        isDisabling: false,
        error:
          error.message ||
          "Failed to subscribe to push notifications. Please try again.",
        diagnostics: {
          swReady: isReady,
          permission: Notification.permission,
          hasSubscription: false,
        },
      }));
      return false;
    }
  }, [isSupported, isReady, registration, actor, isAuthenticated]);

  const unsubscribe = useCallback(async () => {
    setState((prev) => ({ ...prev, isDisabling: true, error: null }));

    try {
      // Deactivate on the backend first so the server stops sending pushes.
      // Only remove THIS caller's subscription — do NOT flip the global
      // setPushEnabled(false) flag, which would stop push delivery for ALL
      // users and flip other users' UI to Off.
      if (actor) {
        // Remove the caller's subscription from the backend map so a disabled
        // user's subscription is actually deactivated and will not receive
        // pushes.
        try {
          await actor.removePushSubscription();
        } catch {
          // ignore — still unsubscribe locally
        }
      }

      // Unsubscribe locally if a subscription exists.
      if (state.subscription) {
        await state.subscription.unsubscribe();
      }

      setState({
        isSubscribed: false,
        isSubscribing: false,
        isDisabling: false,
        error: null,
        subscription: null,
        diagnostics: state.diagnostics
          ? {
              ...state.diagnostics,
              hasSubscription: false,
            }
          : null,
      });
      return true;
    } catch (error: any) {
      console.error("[Push] Unsubscribe failed:", error);
      setState((prev) => ({
        ...prev,
        isDisabling: false,
        error: error.message || "Failed to unsubscribe",
      }));
      return false;
    }
  }, [state.subscription, state.diagnostics, actor]);

  return {
    ...state,
    isSupported,
    isAuthenticated,
    subscribe,
    unsubscribe,
  };
}

// Helper function to convert the base64url VAPID public key to a Uint8Array
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
