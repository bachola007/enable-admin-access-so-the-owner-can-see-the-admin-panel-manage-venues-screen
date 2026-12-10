import { AlertCircle, Bell, BellOff, Loader2, LogIn } from "lucide-react";
import { useInternetIdentity } from "../hooks/useInternetIdentity";
import { usePushSubscription } from "../hooks/usePushSubscription";

export default function PushNotificationsPanel() {
  const {
    isSupported,
    isSubscribed,
    isSubscribing,
    isDisabling,
    error,
    subscribe,
    unsubscribe,
    diagnostics,
    isAuthenticated,
  } = usePushSubscription();
  const { login, loginStatus } = useInternetIdentity();
  const isLoggingIn = loginStatus === "logging-in";

  const swReady = diagnostics?.swReady ?? false;
  const permission =
    diagnostics?.permission ?? ("default" as NotificationPermission);
  const hasSubscription = diagnostics?.hasSubscription ?? false;
  const busy = isSubscribing || isDisabling;

  const handleToggle = () => {
    if (isSubscribed) {
      void unsubscribe();
    } else {
      void subscribe();
    }
  };

  const handleSignIn = async () => {
    try {
      await login();
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="glass-card rounded-xl p-4"
      data-ocid="push_notifications.panel"
    >
      {/* Header row with toggle + badge */}
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
          <Bell className="w-5 h-5 text-primary" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-foreground mb-0.5">
            Track Notifications
          </h3>
          <p className="text-xs text-muted-foreground">
            Get notified when the track changes on Mawalking Radio.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isSubscribed}
          aria-label="Track notifications"
          data-state={isSubscribed ? "checked" : "unchecked"}
          data-ocid="push_notifications.toggle"
          onClick={handleToggle}
          disabled={
            !isSupported || busy || permission === "denied" || !isAuthenticated
          }
          className="notif-toggle"
        >
          <span className="notif-toggle-thumb" aria-hidden="true" />
        </button>
      </div>

      {/* Status badge */}
      <div className="mb-4">
        {isSubscribed ? (
          <span
            className="notif-badge notif-badge--enabled"
            data-ocid="push_notifications.status_enabled"
          >
            <span className="notif-badge-dot" aria-hidden="true" />
            Enabled
          </span>
        ) : (
          <span
            className="notif-badge notif-badge--disabled"
            data-ocid="push_notifications.status_disabled"
          >
            <span className="notif-badge-dot" aria-hidden="true" />
            Off
          </span>
        )}
      </div>

      {/* Status indicators */}
      <div className="space-y-2 mb-4">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Service Worker</span>
          <span
            className={`notif-badge ${swReady ? "notif-badge--enabled" : "notif-badge--warning"}`}
          >
            <span className="notif-badge-dot" aria-hidden="true" />
            {swReady ? "Ready" : "Not ready"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Permission</span>
          <span
            className={`notif-badge ${
              permission === "granted"
                ? "notif-badge--enabled"
                : permission === "denied"
                  ? "notif-badge--error"
                  : "notif-badge--warning"
            }`}
          >
            <span className="notif-badge-dot" aria-hidden="true" />
            {permission === "granted"
              ? "Granted"
              : permission === "denied"
                ? "Denied"
                : "Not set"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Subscription</span>
          <span
            className={`notif-badge ${hasSubscription ? "notif-badge--enabled" : "notif-badge--disabled"}`}
          >
            <span className="notif-badge-dot" aria-hidden="true" />
            {hasSubscription ? "Active" : "Inactive"}
          </span>
        </div>
      </div>

      {/* Explanation */}
      <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
        When enabled, Mawalking Radio will send you a notification whenever the
        currently playing track changes — even when the app is closed.
      </p>

      {/* Not logged in — prompt to sign in before enabling */}
      {!isAuthenticated && (
        <div
          className="flex flex-col gap-3 p-3 rounded-lg bg-secondary mb-4"
          data-ocid="push_notifications.login_required"
        >
          <div className="flex items-start gap-2">
            <LogIn
              className="w-4 h-4 text-primary flex-shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-xs text-muted-foreground leading-relaxed">
              Sign in with Internet Identity to enable track notifications. Your
              notifications are tied to your account, so you need to be logged
              in first.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={isLoggingIn}
            data-ocid="push_notifications.sign_in_button"
            className="w-full min-h-[44px] rounded-xl bg-primary text-primary-foreground font-semibold text-sm btn-press disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isLoggingIn ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogIn className="w-4 h-4" aria-hidden="true" />
            )}
            {isLoggingIn ? "Signing in…" : "Sign in with Internet Identity"}
          </button>
        </div>
      )}

      {/* Error */}
      {error && (
        <div
          className="flex items-start gap-2 p-3 rounded-lg bg-destructive/20 border border-destructive/40 mb-4"
          data-ocid="push_notifications.error_state"
        >
          <AlertCircle
            className="w-4 h-4 text-destructive flex-shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-xs text-destructive">{error}</p>
        </div>
      )}

      {/* Unsupported */}
      {!isSupported && (
        <div
          className="flex items-center gap-2 p-3 rounded-lg bg-secondary"
          data-ocid="push_notifications.empty_state"
        >
          <BellOff
            className="w-4 h-4 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-xs text-muted-foreground">
            Push notifications are not supported on this device.
          </p>
        </div>
      )}

      {/* Action */}
      {isSupported && isAuthenticated && (
        <button
          type="button"
          onClick={handleToggle}
          disabled={busy || permission === "denied"}
          data-ocid={
            isSubscribed
              ? "push_notifications.disable_button"
              : "push_notifications.enable_button"
          }
          className={`w-full min-h-[44px] rounded-xl font-semibold text-sm transition-all duration-200 btn-press disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${
            isSubscribed
              ? "bg-secondary text-foreground border border-border"
              : "bg-primary text-primary-foreground"
          }`}
        >
          {busy ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : isSubscribed ? (
            <BellOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Bell className="w-4 h-4" aria-hidden="true" />
          )}
          {busy
            ? isSubscribed
              ? "Disabling…"
              : "Enabling…"
            : isSubscribed
              ? "Disable Track Notifications"
              : permission === "denied"
                ? "Permission Denied"
                : "Enable Track Notifications"}
        </button>
      )}
    </div>
  );
}
