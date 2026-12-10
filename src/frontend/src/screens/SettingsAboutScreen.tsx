import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronRight,
  Copy,
  Globe,
  Info,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Shield,
  User,
} from "lucide-react";
import { useState } from "react";
import PushNotificationsPanel from "../components/PushNotificationsPanel";
import { useAdminRole } from "../hooks/useAdminRole";
import { useInternetIdentity } from "../hooks/useInternetIdentity";

interface SettingsAboutScreenProps {
  onNavigateToVenueSubmit: () => void;
  onNavigateToAdminVenues: () => void;
}

export default function SettingsAboutScreen({
  onNavigateToVenueSubmit,
  onNavigateToAdminVenues,
}: SettingsAboutScreenProps) {
  const { identity, login, clear, loginStatus, isAuthenticated } =
    useInternetIdentity();
  // Backend-authoritative admin check via checkIsAdmin() — async, has loading state
  const { isAdmin, isLoading: isAdminLoading } = useAdminRole();

  const queryClient = useQueryClient();
  const isLoggingIn = loginStatus === "logging-in";

  const [copied, setCopied] = useState(false);

  const handleAuth = async () => {
    if (isAuthenticated) {
      await clear();
      queryClient.clear();
    } else {
      try {
        await login();
      } catch {
        // ignore
      }
    }
  };

  const handleCopyPrincipal = async () => {
    const id = identity?.getPrincipal().toString() ?? "";
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const year = new Date().getFullYear();
  const appId = encodeURIComponent(
    window.location.hostname || "mawalkingradio",
  );

  return (
    <main className="flex flex-col min-h-screen w-full px-4 pt-6 pb-32">
      <h1 className="text-xl font-bold text-foreground mb-6">Settings</h1>

      {/* Account Section */}
      <section className="mb-6" aria-labelledby="account-heading">
        <h2
          id="account-heading"
          className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3"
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
                <p className="text-xs text-muted-foreground">Logged in as</p>
                <p className="text-xs text-foreground font-medium break-all leading-relaxed">
                  {identity?.getPrincipal().toString()}
                </p>
                <button
                  type="button"
                  onClick={handleCopyPrincipal}
                  data-ocid="settings.copy_principal_button"
                  className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
                >
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  {copied ? "Copied!" : "Copy ID"}
                </button>
                {isAdminLoading ? (
                  <p
                    className="text-xs font-semibold mt-0.5 text-muted-foreground inline-flex items-center gap-1.5"
                    data-ocid="settings.admin_status_loading"
                  >
                    <Loader2
                      className="w-3 h-3 animate-spin"
                      aria-hidden="true"
                    />
                    Checking admin access…
                  </p>
                ) : (
                  <p
                    className={`text-xs font-semibold mt-0.5 ${isAdmin ? "text-accent" : "text-muted-foreground"}`}
                    data-ocid="settings.admin_status"
                  >
                    {isAdmin ? "✓ Admin" : "Standard user"}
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
                className="w-5 h-5 text-destructive flex-shrink-0"
                aria-hidden="true"
              />
            ) : (
              <LogIn
                className="w-5 h-5 text-primary flex-shrink-0"
                aria-hidden="true"
              />
            )}
            <span
              className={`text-sm font-medium ${isAuthenticated ? "text-destructive" : "text-foreground"}`}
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

      {/* Admin Panel section — only visible after login when principal matches admin */}
      {isAdmin && (
        <section className="mb-6" aria-labelledby="admin-panel-heading">
          <h2
            id="admin-panel-heading"
            className="text-xs font-bold uppercase tracking-widest mb-3 text-accent"
          >
            ✓ Admin Panel
          </h2>
          <div className="glass-card rounded-xl overflow-hidden border border-accent/30">
            <div className="flex items-center gap-2 px-4 py-2 bg-accent/10 border-b border-accent/20">
              <Shield className="w-4 h-4 text-accent" aria-hidden="true" />
              <span className="text-xs font-semibold text-accent">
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
                className="w-5 h-5 text-accent flex-shrink-0"
                aria-hidden="true"
              />
              <span className="flex-1 text-left text-sm font-medium text-foreground">
                Manage Venues
              </span>
              <ChevronRight
                className="w-4 h-4 text-muted-foreground"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>
      )}

      {/* Notifications */}
      <section className="mb-6" aria-labelledby="notifications-heading">
        <h2
          id="notifications-heading"
          className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3"
        >
          Notifications
        </h2>
        <PushNotificationsPanel />
      </section>

      {/* Venues */}
      <section className="mb-6" aria-labelledby="venues-heading">
        <h2
          id="venues-heading"
          className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3"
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
            <span className="flex-1 text-left text-sm font-medium text-foreground">
              Submit a Venue
            </span>
            <ChevronRight
              className="w-4 h-4 text-muted-foreground"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      {/* About */}
      <section className="mb-6" aria-labelledby="about-heading">
        <h2
          id="about-heading"
          className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3"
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
            <span className="text-sm text-foreground">
              info@mawalkingradio.com
            </span>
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
            <span className="text-sm text-foreground">
              www.mawalkingradio.com
            </span>
          </a>
          <div className="flex items-center gap-3 px-4 min-h-[56px]">
            <Info
              className="w-5 h-5 text-primary flex-shrink-0"
              aria-hidden="true"
            />
            <span className="text-sm text-muted-foreground">Version 1.0.0</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto pt-4 text-center">
        <p className="text-xs text-muted-foreground">
          © {year} Mawalking Radio. Built with{" "}
          <span className="text-destructive" aria-hidden="true">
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
