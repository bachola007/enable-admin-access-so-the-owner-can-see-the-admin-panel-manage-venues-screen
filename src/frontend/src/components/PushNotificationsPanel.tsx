import { AlertCircle, Bell, BellOff, CheckCircle, Loader2 } from "lucide-react";
import React from "react";
import { usePushSubscription } from "../hooks/usePushSubscription";

export default function PushNotificationsPanel() {
  const {
    isSupported,
    isSubscribed,
    isSubscribing,
    error,
    subscribe,
    diagnostics,
  } = usePushSubscription();

  const swReady = diagnostics?.swReady ?? false;
  const permission =
    diagnostics?.permission ?? ("default" as NotificationPermission);

  return (
    <div className="glass-card rounded-xl p-4">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
          <Bell className="w-5 h-5 text-primary" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-white mb-0.5">
            Push Notifications
          </h3>
          <p className="text-xs text-zinc-300">
            Get notified when your favorite shows go live.
          </p>
        </div>
      </div>

      {/* Status */}
      <div className="space-y-2 mb-4">
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-300">Service Worker</span>
          <span
            className={`text-xs font-medium ${swReady ? "text-emerald-400" : "text-zinc-400"}`}
          >
            {swReady ? "Ready" : "Not ready"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-300">Permission</span>
          <span
            className={`text-xs font-medium ${
              permission === "granted"
                ? "text-emerald-400"
                : permission === "denied"
                  ? "text-red-400"
                  : "text-zinc-400"
            }`}
          >
            {permission === "granted"
              ? "Granted"
              : permission === "denied"
                ? "Denied"
                : "Not set"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-300">Subscription</span>
          <span
            className={`text-xs font-medium ${isSubscribed ? "text-emerald-400" : "text-zinc-400"}`}
          >
            {isSubscribed ? "Active" : "Inactive"}
          </span>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-red-900/40 border border-red-600/40 mb-4">
          <AlertCircle
            className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="text-xs text-red-300">{error}</p>
        </div>
      )}

      {/* Action */}
      {!isSupported ? (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-secondary">
          <BellOff className="w-4 h-4 text-zinc-400" aria-hidden="true" />
          <p className="text-xs text-zinc-300">
            Push notifications not supported on this device.
          </p>
        </div>
      ) : isSubscribed ? (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-900/30 border border-emerald-600/30">
          <CheckCircle
            className="w-4 h-4 text-emerald-400 flex-shrink-0"
            aria-hidden="true"
          />
          <p className="text-xs text-emerald-300 font-medium">
            Notifications enabled
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={subscribe}
          disabled={isSubscribing || permission === "denied"}
          className="w-full min-h-[44px] rounded-xl bg-primary text-primary-foreground font-semibold text-sm transition-all duration-200 btn-press disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isSubscribing ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Bell className="w-4 h-4" aria-hidden="true" />
          )}
          {permission === "denied"
            ? "Permission Denied"
            : "Enable Notifications"}
        </button>
      )}
    </div>
  );
}
