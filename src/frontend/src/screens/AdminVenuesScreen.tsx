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
import React, { useState } from "react";
import { useAdminRole } from "../hooks/useAdminRole";
import {
  type AuditEntry,
  useAllVenues,
  useApproveVenue,
  useAuditLog,
  usePendingVenues,
  useRejectVenue,
  useRemoveVenue,
} from "../hooks/useVenueQueries";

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
  const { isAdmin, isLoading: adminLoading } = useAdminRole();

  const { data: pendingVenues = [], isLoading: pendingLoading } =
    usePendingVenues();
  const { data: allVenues = [], isLoading: allLoading } = useAllVenues();
  const {
    data: auditEntries = [],
    isLoading: auditLoading,
    error: auditError,
    refetch: refetchAudit,
  } = useAuditLog();
  const { mutate: approveVenue, isPending: approving } = useApproveVenue();
  const { mutate: rejectVenue, isPending: rejecting } = useRejectVenue();
  const { mutate: removeVenue, isPending: removing } = useRemoveVenue();

  const approvedVenues = allVenues.filter((v) => v.venue_status === "approved");
  const isLoading = pendingLoading || allLoading;
  const sortedAuditEntries = [...auditEntries].sort((a, b) =>
    a.timestamp > b.timestamp ? -1 : 1,
  );

  if (adminLoading) {
    return (
      <main className="flex items-center justify-center min-h-screen">
        <Loader2
          className="w-8 h-8 text-primary animate-spin"
          aria-hidden="true"
        />
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="flex flex-col items-center justify-center min-h-screen px-4 text-center">
        <div className="w-16 h-16 rounded-full bg-red-900/30 flex items-center justify-center mb-4">
          <Shield className="w-8 h-8 text-red-400" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Access Denied</h2>
        <p className="text-zinc-300 text-sm mb-6">
          You need admin privileges to access this page.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-6 rounded-xl bg-secondary text-white font-semibold text-sm btn-press"
        >
          Go Back
        </button>
      </main>
    );
  }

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
          <ChevronLeft className="w-5 h-5 text-white" aria-hidden="true" />
        </button>
        <h1 className="text-xl font-bold text-white">Manage Venues</h1>
      </div>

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
                : "bg-secondary text-zinc-300 hover:text-white"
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
                  className="w-10 h-10 text-red-400 mb-3"
                  aria-hidden="true"
                />
                <p className="text-white font-semibold mb-1">
                  Failed to load activity log
                </p>
                <p className="text-zinc-300 text-sm mb-4">
                  An error occurred while fetching the log.
                </p>
                <button
                  type="button"
                  onClick={() => refetchAudit()}
                  className="min-h-[44px] px-5 rounded-xl bg-secondary text-white font-semibold text-sm btn-press"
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
                  className="w-10 h-10 text-zinc-500 mb-3"
                  aria-hidden="true"
                />
                <p className="text-white font-semibold mb-1">No activity yet</p>
                <p className="text-zinc-300 text-sm">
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
                      <span className="text-sm font-bold text-white leading-tight">
                        {entry.action}
                      </span>
                      <span className="text-xs text-zinc-400 shrink-0 text-right">
                        {formatTimestampEST(entry.timestamp)}
                      </span>
                    </div>
                    {entry.details && (
                      <p className="text-sm text-zinc-200 mb-2">
                        {entry.details}
                      </p>
                    )}
                    <p className="text-xs text-zinc-400 font-mono break-all">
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
            <p className="text-xs text-zinc-300">
              New venue submissions appear here for review. Tap{" "}
              <span className="text-emerald-400 font-semibold">Approve</span> to
              make a venue visible to all users, or{" "}
              <span className="text-red-400 font-semibold">Reject</span> to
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
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <AlertCircle
              className="w-10 h-10 text-zinc-500 mb-3"
              aria-hidden="true"
            />
            <p className="text-white font-semibold mb-1">
              No {activeTab} venues
            </p>
            <p className="text-zinc-300 text-sm">
              {activeTab === "pending"
                ? "All submissions have been reviewed."
                : "No venues have been approved yet."}
            </p>
          </div>
        ) : activeTab !== "activity" ? (
          <div className="flex flex-col gap-3">
            {displayVenues.map((venue) => (
              <div key={venue.id} className="glass-card rounded-xl p-4">
                <div className="mb-3">
                  <h3 className="text-base font-bold text-white mb-0.5">
                    {venue.name}
                  </h3>
                  <p className="text-xs text-zinc-300">
                    {venue.address.city}, {venue.address.state}
                  </p>
                  {venue.description && (
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                      {venue.description}
                    </p>
                  )}
                </div>

                <div className="flex gap-2">
                  {activeTab === "pending" && (
                    <>
                      <button
                        type="button"
                        onClick={() => approveVenue(venue.id)}
                        disabled={approving}
                        className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg bg-emerald-700/60 hover:bg-emerald-700/80 text-white text-sm font-semibold transition-all duration-200 btn-press disabled:opacity-50"
                        aria-label={`Approve ${venue.name}`}
                      >
                        {approving ? (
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
                        onClick={() => rejectVenue(venue.id)}
                        disabled={rejecting}
                        className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg bg-red-900/60 hover:bg-red-900/80 text-white text-sm font-semibold transition-all duration-200 btn-press disabled:opacity-50"
                        aria-label={`Reject ${venue.name}`}
                      >
                        {rejecting ? (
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
                      onClick={() => removeVenue(venue.id)}
                      disabled={removing}
                      className="flex-1 flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg bg-red-900/60 hover:bg-red-900/80 text-white text-sm font-semibold transition-all duration-200 btn-press disabled:opacity-50"
                      aria-label={`Remove ${venue.name}`}
                    >
                      {removing ? (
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
