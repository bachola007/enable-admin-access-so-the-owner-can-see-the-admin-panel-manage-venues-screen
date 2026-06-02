import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronRight,
  Globe,
  Info,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  RefreshCw,
  Shield,
  User,
} from "lucide-react";
import React, { useEffect } from "react";
import PushNotificationsPanel from "../components/PushNotificationsPanel";
import { useAdminRole } from "../hooks/useAdminRole";
import { useInternetIdentity } from "../hooks/useInternetIdentity";
import {
  useRequestAdminRole,
  useResetAndClaimAdmin,
} from "../hooks/useResetAndClaimAdmin";

interface SettingsAboutScreenProps {
  onNavigateToVenueSubmit: () => void;
  onNavigateToAdminVenues: () => void;
}

export default function SettingsAboutScreen({
  onNavigateToVenueSubmit,
  onNavigateToAdminVenues,
}: SettingsAboutScreenProps) {
  const { identity, login, clear, loginStatus } = useInternetIdentity();
  const {
    isAdmin,
    isLoading: adminLoading,
    isFetched: adminFetched,
    backendUnavailable,
    refetch: refetchAdmin,
    retryAdminCheck,
  } = useAdminRole();

  // Claim Admin (first-time claim, idempotent)
  const {
    mutate: claimAdmin,
    isPending: claimPending,
    isSuccess: claimSuccess,
    isError: claimError,
    error: claimErrorObj,
    reset: resetClaimMutation,
  } = useRequestAdminRole();

  // Reset & Claim Admin (force-overrides any existing admin)
  const {
    mutate: resetAndClaim,
    isPending: resetPending,
    isSuccess: resetSuccess,
    isError: resetError,
    error: resetErrorObj,
    reset: resetResetMutation,
  } = useResetAndClaimAdmin();

  const queryClient = useQueryClient();
  const isAuthenticated = !!identity;
  const isLoggingIn = loginStatus === "logging-in";

  // After any successful claim, re-fetch admin status
  useEffect(() => {
    if (claimSuccess || resetSuccess) {
      refetchAdmin();
    }
  }, [claimSuccess, resetSuccess, refetchAdmin]);

  const handleAuth = async () => {
    if (isAuthenticated) {
      await clear();
      queryClient.clear();
      resetClaimMutation();
      resetResetMutation();
    } else {
      try {
        await login();
      } catch {
        // ignore
      }
    }
  };

  const handleClaim = () => {
    resetClaimMutation();
    resetResetMutation();
    claimAdmin(undefined);
  };

  const handleResetAndClaim = () => {
    resetClaimMutation();
    resetResetMutation();
    resetAndClaim(undefined);
  };

  const year = new Date().getFullYear();
  const appId = encodeURIComponent(
    window.location.hostname || "mawalkingradio",
  );

  const isPending = claimPending || resetPending;
  const isSuccess = claimSuccess || resetSuccess;
  const isAnyError = claimError || resetError;

  const errorMsg = (() => {
    const err = claimErrorObj || resetErrorObj;
    if (!err) return "Failed to claim admin. Please try again.";
    return err instanceof Error
      ? err.message
      : "Failed to claim admin. Please try again.";
  })();

  // Determine admin section state
  const showConnecting =
    isAuthenticated && adminLoading && !adminFetched && !backendUnavailable;
  const showBackendError = isAuthenticated && backendUnavailable;
  const showAdminPanel =
    isAuthenticated &&
    !adminLoading &&
    (adminFetched || !backendUnavailable) &&
    isAdmin;
  const showClaimSection =
    isAuthenticated && !adminLoading && !isAdmin && !backendUnavailable;

  return (
    <main className="flex flex-col min-h-screen w-full px-4 pt-6 pb-32">
      <h1 className="text-xl font-bold text-white mb-6">Settings</h1>

      {/* Account Section */}
      <section className="mb-6" aria-labelledby="account-heading">
        <h2
          id="account-heading"
          className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3"
        >
          Account
        </h2>
        <div className="glass-card rounded-xl overflow-hidden">
          {isAuthenticated && (
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border/50">
              <div className="w-9 h-9 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 text-primary" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-zinc-400">Logged in as</p>
                <p className="text-sm text-white font-medium truncate">
                  {identity?.getPrincipal().toString().slice(0, 20)}…
                </p>
                {adminLoading ? (
                  <p className="text-xs text-zinc-500 mt-0.5 animate-pulse">
                    Connecting to backend…
                  </p>
                ) : (
                  <p
                    className={`text-xs font-semibold mt-0.5 ${
                      isAdmin ? "text-emerald-400" : "text-zinc-500"
                    }`}
                  >
                    {isAdmin ? "✓ Admin" : "Not admin"}
                  </p>
                )}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleAuth}
            disabled={isLoggingIn}
            data-ocid="settings.login_button"
            className="w-full flex items-center gap-3 px-4 min-h-[56px] hover:bg-white/5 transition-colors btn-press disabled:opacity-50"
          >
            {isAuthenticated ? (
              <LogOut
                className="w-5 h-5 text-red-400 flex-shrink-0"
                aria-hidden="true"
              />
            ) : (
              <LogIn
                className="w-5 h-5 text-primary flex-shrink-0"
                aria-hidden="true"
              />
            )}
            <span
              className={`text-sm font-medium ${isAuthenticated ? "text-red-400" : "text-white"}`}
            >
              {isLoggingIn
                ? "Logging in…"
                : isAuthenticated
                  ? "Log Out"
                  : "Log In with Internet Identity"}
            </span>
          </button>
        </div>
      </section>

      {/* Backend connecting state */}
      {showConnecting && (
        <section className="mb-6">
          <div className="glass-card rounded-xl px-4 py-4">
            <p
              data-ocid="settings.admin_loading_state"
              className="text-xs text-zinc-400 text-center animate-pulse"
            >
              Connecting to backend… Checking admin status…
            </p>
          </div>
        </section>
      )}

      {/* Backend unavailable state */}
      {showBackendError && (
        <section className="mb-6">
          <div className="glass-card rounded-xl px-4 py-4 border border-red-500/30">
            <p
              data-ocid="settings.admin_error_state"
              className="text-sm font-semibold text-red-400 mb-2 text-center"
            >
              Backend unavailable
            </p>
            <p className="text-xs text-zinc-400 text-center mb-3">
              Could not reach the backend canister. Please check your connection
              and try again.
            </p>
            <button
              type="button"
              onClick={() => {
                retryAdminCheck();
                refetchAdmin();
              }}
              data-ocid="settings.admin_retry_button"
              className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-primary/20 border border-primary/40 text-primary font-semibold text-sm btn-press hover:bg-primary/30"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry Connection
            </button>
          </div>
        </section>
      )}

      {/* Admin Panel — only when confirmed admin */}
      {showAdminPanel && (
        <section className="mb-6" aria-labelledby="admin-panel-heading">
          <h2
            id="admin-panel-heading"
            className="text-xs font-bold text-emerald-400 uppercase tracking-widest mb-3"
          >
            ✓ Admin Panel
          </h2>
          <div className="glass-card rounded-xl overflow-hidden border border-emerald-500/30">
            <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border-b border-emerald-500/20">
              <Shield className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span className="text-xs font-semibold text-emerald-400">
                Admin access active — you can manage all venues
              </span>
            </div>
            <button
              type="button"
              onClick={onNavigateToAdminVenues}
              data-ocid="settings.manage_venues_button"
              className="w-full flex items-center gap-3 px-4 min-h-[56px] hover:bg-white/5 transition-colors btn-press"
            >
              <MapPin
                className="w-5 h-5 text-emerald-400 flex-shrink-0"
                aria-hidden="true"
              />
              <span className="flex-1 text-left text-sm font-medium text-white">
                Manage Venues
              </span>
              <ChevronRight
                className="w-4 h-4 text-zinc-400"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>
      )}

      {/* Claim Admin — when logged in but not yet admin */}
      {showClaimSection && (
        <section className="mb-6" aria-labelledby="claim-admin-heading">
          <h2
            id="claim-admin-heading"
            className="text-xs font-bold text-amber-400 uppercase tracking-widest mb-3"
          >
            Admin Access
          </h2>
          <div className="glass-card rounded-xl overflow-hidden border border-amber-500/20">
            <div className="px-4 py-4 space-y-4">
              <div className="flex items-start gap-3">
                <Shield
                  className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-white">
                    Claim Admin Access
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">
                    If you are the station owner, tap below to register your
                    account as admin. Use "Reset & Claim" if you previously
                    registered with a different identity.
                  </p>
                </div>
              </div>

              {isSuccess && (
                <div
                  data-ocid="settings.claim_success_state"
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30"
                >
                  <span
                    className="text-emerald-400 text-base leading-none"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <p className="text-sm font-semibold text-emerald-400">
                    Admin access granted! Refreshing your status…
                  </p>
                </div>
              )}

              {isAnyError && (
                <div
                  data-ocid="settings.claim_error_state"
                  className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/15 border border-red-500/30"
                >
                  <span
                    className="text-red-400 text-sm leading-none mt-0.5"
                    aria-hidden="true"
                  >
                    ✕
                  </span>
                  <p className="text-sm text-red-400">{errorMsg}</p>
                </div>
              )}

              {isPending && (
                <p
                  data-ocid="settings.claim_loading_state"
                  className="text-center text-xs text-amber-400 animate-pulse"
                >
                  Connecting to backend and claiming admin access…
                </p>
              )}

              {/* Primary: Claim Admin */}
              <button
                type="button"
                onClick={handleClaim}
                disabled={isPending || isSuccess}
                data-ocid="settings.claim_admin_button"
                className="w-full flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold text-sm transition-all btn-press disabled:opacity-50 hover:bg-amber-500/30"
              >
                <Shield className="w-5 h-5" aria-hidden="true" />
                {claimPending
                  ? "Claiming Admin Access…"
                  : claimSuccess
                    ? "Admin Access Granted ✓"
                    : "Claim Admin Access"}
              </button>

              {/* Secondary: Reset & Claim (force override) */}
              <button
                type="button"
                onClick={handleResetAndClaim}
                disabled={isPending || isSuccess}
                data-ocid="settings.reset_claim_admin_button"
                className="w-full flex items-center justify-center gap-2 min-h-[48px] rounded-xl bg-zinc-800/60 border border-zinc-600/40 text-zinc-300 font-semibold text-sm transition-all btn-press disabled:opacity-50 hover:bg-zinc-700/60"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                {resetPending
                  ? "Resetting & Claiming…"
                  : resetSuccess
                    ? "Admin Access Granted ✓"
                    : "Reset & Claim Admin"}
              </button>

              <p className="text-xs text-zinc-500 text-center">
                "Reset & Claim" overrides any previous admin registration
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Notifications */}
      <section className="mb-6" aria-labelledby="notifications-heading">
        <h2
          id="notifications-heading"
          className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3"
        >
          Notifications
        </h2>
        <PushNotificationsPanel />
      </section>

      {/* Venues */}
      <section className="mb-6" aria-labelledby="venues-heading">
        <h2
          id="venues-heading"
          className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3"
        >
          Venues
        </h2>
        <div className="glass-card rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={onNavigateToVenueSubmit}
            data-ocid="settings.submit_venue_button"
            className="w-full flex items-center gap-3 px-4 min-h-[56px] hover:bg-white/5 transition-colors btn-press"
          >
            <MapPin
              className="w-5 h-5 text-primary flex-shrink-0"
              aria-hidden="true"
            />
            <span className="flex-1 text-left text-sm font-medium text-white">
              Submit a Venue
            </span>
            <ChevronRight
              className="w-4 h-4 text-zinc-400"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      {/* About */}
      <section className="mb-6" aria-labelledby="about-heading">
        <h2
          id="about-heading"
          className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3"
        >
          About
        </h2>
        <div className="glass-card rounded-xl overflow-hidden divide-y divide-border/50">
          <a
            href="mailto:info@mawalkingradio.com"
            className="flex items-center gap-3 px-4 min-h-[56px] hover:bg-white/5 transition-colors"
          >
            <Mail
              className="w-5 h-5 text-primary flex-shrink-0"
              aria-hidden="true"
            />
            <span className="text-sm text-white">info@mawalkingradio.com</span>
          </a>
          <a
            href="https://www.mawalkingradio.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-4 min-h-[56px] hover:bg-white/5 transition-colors"
          >
            <Globe
              className="w-5 h-5 text-primary flex-shrink-0"
              aria-hidden="true"
            />
            <span className="text-sm text-white">www.mawalkingradio.com</span>
          </a>
          <div className="flex items-center gap-3 px-4 min-h-[56px]">
            <Info
              className="w-5 h-5 text-primary flex-shrink-0"
              aria-hidden="true"
            />
            <span className="text-sm text-zinc-300">Version 1.0.0</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto pt-4 text-center">
        <p className="text-xs text-zinc-500">
          © {year} Mawalking Radio. Built with{" "}
          <span className="text-red-400" aria-hidden="true">
            ♥
          </span>{" "}
          using{" "}
          <a
            href={`https://caffeine.ai/?utm_source=Caffeine-footer&utm_medium=referral&utm_content=${appId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            caffeine.ai
          </a>
        </p>
      </footer>
    </main>
  );
}
