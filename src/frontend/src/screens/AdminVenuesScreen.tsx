import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ClipboardList,
  Info,
  Loader2,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import type { AuditEntry, Venue } from "../backend";
import { useActor } from "../hooks/useActor";
import { useAdminRole } from "../hooks/useAdminRole";
import { useInternetIdentity } from "../hooks/useInternetIdentity";

interface AdminVenuesScreenProps {
  onBack: () => void;
}

type AdminTab = "pending" | "approved" | "activity";

function formatTimestampEST(timestamp: bigint): string {
  const ms = Number(timestamp / 1_000_000n);
  const date = new Date(ms);
  return date.toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  });
}

export default function AdminVenuesScreen({ onBack }: AdminVenuesScreenProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("pending");
  const queryClient = useQueryClient();

  // Backend-authoritative admin status — calls checkIsAdmin() on the canister
  // against its stable ADMIN_PRINCIPAL (no client-side string comparison).
  const { isAdmin, isLoading: isAdminLoading } = useAdminRole();

  // Authenticated actor created with the logged-in Internet Identity so admin
  // operations run as the caller.
  const { identity, isAuthenticated } = useInternetIdentity();
  const { actor } = useActor(isAuthenticated ? identity : undefined);

  // --- Queries (gated on authenticated admin so non-admins never call admin APIs) ---

  const { data: pendingVenues = [], isLoading: pendingLoading } = useQuery<
    Venue[]
  >({
    queryKey: ["admin", "venues", "pending"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getPendingVenues();
    },
    enabled: !!actor && isAdmin,
    staleTime: 1000 * 60,
    retry: 2,
  });

  const { data: allVenues = [], isLoading: allLoading } = useQuery<Venue[]>({
    queryKey: ["admin", "venues", "all"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAllVenues();
    },
    enabled: !!actor && isAdmin,
    staleTime: 1000 * 60,
    retry: 2,
  });

  const {
    data: auditEntries = [],
    isLoading: auditLoading,
    error: auditError,
    refetch: refetchAudit,
  } = useQuery<AuditEntry[]>({
    queryKey: ["admin", "auditLog"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAuditLog();
    },
    enabled: !!actor && isAdmin && activeTab === "activity",
    staleTime: 1000 * 30,
    retry: 2,
  });

  const approveVenueMutation = useMutation({
    mutationFn: async (venueId: string) => {
      if (!actor) throw new Error("Not authenticated");
      await actor.approveVenue(venueId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "venues"] });
    },
  });

  const rejectVenueMutation = useMutation({
    mutationFn: async (venueId: string) => {
      if (!actor) throw new Error("Not authenticated");
      await actor.rejectVenue(venueId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "venues"] });
    },
  });

  const removeVenueMutation = useMutation({
    mutationFn: async (venueId: string) => {
      if (!actor) throw new Error("Not authenticated");
      await actor.removeVenue(venueId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "venues"] });
    },
  });

  const approvedVenues = allVenues.filter((v) => v.venue_status === "approved");
  const isLoading = pendingLoading || allLoading;
  const sortedAuditEntries = [...auditEntries].sort((a, b) =>
    a.timestamp > b.timestamp ? -1 : 1,
  );

  // --- Render guards ---

  // Guard 1: definitively not logged in → Login Required
  if (!isAuthenticated) {
    return (
      <main className="flex flex-col min-h-screen w-full">
        <div className="flex items-center gap-3 px-4 pt-6 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors btn-press focus:outline-none focus:ring-2 focus:ring-primary"
            aria-label="Go back"
          >
            <ChevronLeft
              className="w-5 h-5 text-foreground"
              aria-hidden="true"
            />
          </button>
          <h1 className="text-xl font-bold text-foreground">Manage Venues</h1>
        </div>
        <div className="flex flex-col items-center justify-center flex-1 px-4 py-16 text-center">
          <div className="w-16 h-16 rounded-full bg-red-900/30 flex items-center justify-center mb-4">
            <Shield className="w-8 h-8 text-destructive" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">
            Login Required
          </h2>
          <p className="text-muted-foreground text-sm mb-6">
            Please log in with Internet Identity in Settings to access the Admin
            Panel.
          </p>
          <button
            type="button"
            onClick={onBack}
            data-ocid="admin.go_back_button"
            className="min-h-[44px] px-6 rounded-xl bg-secondary text-foreground font-semibold text-sm btn-press"
          >
            Go Back to Settings
          </button>
        </div>
      </main>
    );
  }

  // Guard 2: authenticated but the actor failed to create → error/retry
  if (actor === null) {
    return (
      <main className="flex flex-col min-h-screen w-full">
        <div className="flex items-center gap-3 px-4 pt-6 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors btn-press focus:outline-none focus:ring-2 focus:ring-primary"
            aria-label="Go back"
          >
            <ChevronLeft
              className="w-5 h-5 text-foreground"
              aria-hidden="true"
            />
          </button>
          <h1 className="text-xl font-bold text-foreground">Manage Venues</h1>
        </div>
        <div
          className="flex flex-col items-center justify-center flex-1 px-4 py-16 text-center"
          data-ocid="admin.venues.error_state"
        >
          <div className="w-16 h-16 rounded-full bg-red-900/30 flex items-center justify-center mb-4">
            <AlertCircle
              className="w-8 h-8 text-destructive"
              aria-hidden="true"
            />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">
            Unable to connect
          </h2>
          <p className="text-muted-foreground text-sm mb-6">
            Could not create an authenticated connection to the backend. Please
            try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            data-ocid="admin.venues.retry_button"
            className="min-h-[44px] px-6 rounded-xl bg-primary text-primary-foreground font-semibold text-sm btn-press"
          >
            Retry
          </button>
        </div>
      </main>
    );
  }

  // Guard 3: authenticated, admin check still in flight → spinner
  if (isAdminLoading) {
    return (
      <main className="flex flex-col min-h-screen w-full">
        <div className="flex items-center gap-3 px-4 pt-6 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors btn-press focus:outline-none focus:ring-2 focus:ring-primary"
            aria-label="Go back"
          >
            <ChevronLeft
              className="w-5 h-5 text-foreground"
              aria-hidden="true"
            />
          </button>
          <h1 className="text-xl font-bold text-foreground">Manage Venues</h1>
        </div>
        <div
          className="flex flex-col items-center justify-center flex-1 px-4 py-16"
          data-ocid="admin.venues.loading_state"
        >
          <Loader2
            className="w-10 h-10 text-primary animate-spin mb-4"
            aria-hidden="true"
          />
          <p className="text-muted-foreground text-sm">
            Checking admin access…
          </p>
        </div>
      </main>
    );
  }

  // Guard 4: authenticated but not admin → unauthorized (no admin UI/APIs)
  if (!isAdmin) {
    return (
      <main className="flex flex-col min-h-screen w-full">
        <div className="flex items-center gap-3 px-4 pt-6 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="w-11 h-11 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors btn-press focus:outline-none focus:ring-2 focus:ring-primary"
            aria-label="Go back"
          >
            <ChevronLeft
              className="w-5 h-5 text-foreground"
              aria-hidden="true"
            />
          </button>
          <h1 className="text-xl font-bold text-foreground">Manage Venues</h1>
        </div>
        <div
          className="flex flex-col items-center justify-center flex-1 px-4 py-16 text-center"
          data-ocid="admin.venues.unauthorized_state"
        >
          <div className="w-16 h-16 rounded-full bg-red-900/30 flex items-center justify-center mb-4">
            <Shield className="w-8 h-8 text-destructive" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">
            Unauthorized
          </h2>
          <p className="text-muted-foreground text-sm mb-6">
            Your account does not have admin access to this panel.
          </p>
          <button
            type="button"
            onClick={onBack}
            data-ocid="admin.venues.back_button"
            className="min-h-[44px] px-6 rounded-xl bg-secondary text-foreground font-semibold text-sm btn-press"
          >
            Back to Settings
          </button>
        </div>
      </main>
    );
  }

  // actor is guaranteed non-null and isAdmin is true beyond this point

  const displayVenues =
    activeTab === "pending" ? pendingVenues : approvedVenues;

  return (
    <main className="flex flex-col min-h-screen w-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-6 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="w-11 h-11 flex items-center justify-center rounded-full bg-secondary hover:bg-secondary/80 transition-colors btn-press focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Go back"
        >
          <ChevronLeft className="w-5 h-5 text-foreground" aria-hidden="true" />
        </button>
        <h1 className="text-xl font-bold text-foreground">Manage Venues</h1>
      </div>

      {/* Admin identification banner */}
      {isAdmin && (
        <div className="mx-4 mb-3 px-3 py-2 rounded-xl bg-emerald-900/30 border border-emerald-700/40 flex items-center gap-2">
          <Shield
            className="w-4 h-4 text-emerald-400 flex-shrink-0"
            aria-hidden="true"
          />
          <p className="text-xs text-emerald-300 font-semibold">
            Admin view — you can see all venue submissions
          </p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 px-4 mb-4">
        {(["pending", "approved", "activity"] as AdminTab[]).map((tab) => (
          <button
            type="button"
            key={tab}
            data-ocid={`admin.venues.${tab}.tab`}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 min-h-[44px] rounded-xl text-xs font-semibold capitalize transition-all duration-200 btn-press ${
              activeTab === tab
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab === "activity" ? "Activity" : tab}
            {tab === "pending" && pendingVenues.length > 0 && (
              <span className="ml-2 px-1.5 py-0.5 rounded-full bg-white/20 text-xs">
                {pendingVenues.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 px-4 pb-32" data-ocid="admin.venues.content.panel">
        {/* Activity Log tab */}
        {activeTab === "activity" && (
          <div data-ocid="admin.venues.activity.panel">
            {auditLoading ? (
              <div
                className="flex items-center justify-center py-16"
                data-ocid="admin.activity.loading_state"
              >
                <Loader2
                  className="w-8 h-8 text-primary animate-spin"
                  aria-hidden="true"
                />
              </div>
            ) : auditError ? (
              <div
                className="flex flex-col items-center justify-center py-16 text-center"
                data-ocid="admin.activity.error_state"
              >
                <AlertCircle
                  className="w-10 h-10 text-destructive mb-3"
                  aria-hidden="true"
                />
                <p className="text-foreground font-semibold mb-1">
                  Failed to load activity log
                </p>
                <p className="text-muted-foreground text-sm mb-4">
                  An error occurred while fetching the log.
                </p>
                <button
                  type="button"
                  onClick={() => refetchAudit()}
                  className="min-h-[44px] px-5 rounded-xl bg-secondary text-foreground font-semibold text-sm btn-press"
                >
                  Retry
                </button>
              </div>
            ) : sortedAuditEntries.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center py-16 text-center"
                data-ocid="admin.activity.empty_state"
              >
                <ClipboardList
                  className="w-10 h-10 text-muted-foreground mb-3"
                  aria-hidden="true"
                />
                <p className="text-foreground font-semibold mb-1">
                  No activity yet
                </p>
                <p className="text-muted-foreground text-sm">
                  Admin actions will be recorded here.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {sortedAuditEntries.map((entry: AuditEntry, idx: number) => (
                  <div
                    key={`${String(entry.timestamp)}-${idx}`}
                    className="glass-card rounded-xl p-4"
                    data-ocid={`admin.activity.item.${idx + 1}`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="text-sm font-bold text-foreground leading-tight">
                        {entry.action}
                      </span>
                      <span className="text-xs text-muted-foreground shrink-0 text-right">
                        {formatTimestampEST(entry.timestamp)}
                      </span>
                    </div>
                    {entry.details && (
                      <p className="text-sm text-muted-foreground mb-2">
                        {entry.details}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground font-mono break-all">
                      {entry.caller.length > 16
                        ? `${entry.caller.slice(0, 16)}...`
                        : entry.caller}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Workflow guidance — pending tab only */}
        {activeTab === "pending" && (
          <div className="glass-card rounded-xl p-3 mb-3 flex items-start gap-2">
            <Info
              className="w-4 h-4 text-primary flex-shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-xs text-muted-foreground">
              New venue submissions appear here for review. Tap{" "}
              <span className="text-emerald-400 font-semibold">Approve</span> to
              make a venue visible to all users, or{" "}
              <span className="text-destructive font-semibold">Reject</span> to
              decline the submission.
            </p>
          </div>
        )}

        {activeTab !== "activity" && isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2
              className="w-8 h-8 text-primary animate-spin"
              aria-hidden="true"
            />
          </div>
        ) : activeTab !== "activity" && displayVenues.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center py-16 text-center"
            data-ocid="admin.venues.empty_state"
          >
            <AlertCircle
              className="w-10 h-10 text-muted-foreground mb-3"
              aria-hidden="true"
            />
            <p className="text-foreground font-semibold mb-1">
              No {activeTab} venues
            </p>
            <p className="text-muted-foreground text-sm">
              {activeTab === "pending"
                ? "All submissions have been reviewed."
                : "No venues have been approved yet."}
            </p>
          </div>
        ) : activeTab !== "activity" ? (
          <div className="flex flex-col gap-3">
            {displayVenues.map((venue, venueIdx) => (
              <div
                key={venue.id}
                className="glass-card rounded-xl p-4"
                data-ocid={`admin.venues.item.${venueIdx + 1}`}
              >
                <div className="mb-3">
                  <h3 className="text-base font-bold text-foreground mb-0.5">
                    {venue.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {venue.address.city}, {venue.address.state}
                  </p>
                  {venue.description && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {venue.description}
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  {activeTab === "pending" && (
                    <>
                      <button
                        type="button"
                        onClick={() => approveVenueMutation.mutate(venue.id)}
                        disabled={approveVenueMutation.isPending}
                        data-ocid={`admin.venues.approve_button.${venueIdx + 1}`}
                        className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg bg-emerald-700/60 hover:bg-emerald-700/80 text-foreground text-sm font-semibold transition-all duration-200 btn-press disabled:opacity-50"
                        aria-label={`Approve ${venue.name}`}
                      >
                        {approveVenueMutation.isPending ? (
                          <Loader2
                            className="w-4 h-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Check className="w-4 h-4" aria-hidden="true" />
                        )}
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectVenueMutation.mutate(venue.id)}
                        disabled={rejectVenueMutation.isPending}
                        data-ocid={`admin.venues.reject_button.${venueIdx + 1}`}
                        className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg bg-red-900/60 hover:bg-red-900/80 text-foreground text-sm font-semibold transition-all duration-200 btn-press disabled:opacity-50"
                        aria-label={`Reject ${venue.name}`}
                      >
                        {rejectVenueMutation.isPending ? (
                          <Loader2
                            className="w-4 h-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <X className="w-4 h-4" aria-hidden="true" />
                        )}
                        Reject
                      </button>
                    </>
                  )}
                  {activeTab === "approved" && (
                    <button
                      type="button"
                      onClick={() => removeVenueMutation.mutate(venue.id)}
                      disabled={removeVenueMutation.isPending}
                      data-ocid={`admin.venues.remove_button.${venueIdx + 1}`}
                      className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg bg-red-900/60 hover:bg-red-900/80 text-foreground text-sm font-semibold transition-all duration-200 btn-press disabled:opacity-50"
                      aria-label={`Remove ${venue.name}`}
                    >
                      {removeVenueMutation.isPending ? (
                        <Loader2
                          className="w-4 h-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      )}
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </main>
  );
}
