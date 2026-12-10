import { useQuery } from "@tanstack/react-query";
import { useActor } from "./useActor";
import { useInternetIdentity } from "./useInternetIdentity";

/**
 * useAdminRole — backend-authoritative admin check.
 *
 * Determines admin status by calling the backend `checkIsAdmin()` against the
 * canister's stable ADMIN_PRINCIPAL, NOT by a client-side string comparison.
 * The hook creates an authenticated backend actor using the logged-in Internet
 * Identity and calls `checkIsAdmin()` to determine `isAdmin`.
 *
 * - `isAdmin` is `true` only when authenticated AND the backend reports the
 *   caller as admin.
 * - `isLoading` is `true` while the backend check is in flight.
 * - `isFetched` is `true` once the backend check has resolved.
 *
 * Public surface is preserved: returns `{ isAdmin, isLoading, isFetched }` so
 * all consuming screens (HomeLiveScreen, AdminVenuesScreen,
 * SettingsAboutScreen, VenuesListScreen) keep working unchanged.
 */
export function useAdminRole() {
  const { identity, isAuthenticated } = useInternetIdentity();
  const { actor } = useActor(isAuthenticated ? identity : undefined);

  const { data, isLoading, isFetched } = useQuery({
    queryKey: ["adminRole", identity?.getPrincipal().toText() ?? "anonymous"],
    queryFn: async () => {
      if (!actor) return false;
      return actor.checkIsAdmin();
    },
    enabled: isAuthenticated && !!actor,
  });

  return {
    isAdmin: isAuthenticated ? (data ?? false) : false,
    isLoading: isAuthenticated && isLoading,
    isFetched: isAuthenticated ? isFetched : true,
  };
}
