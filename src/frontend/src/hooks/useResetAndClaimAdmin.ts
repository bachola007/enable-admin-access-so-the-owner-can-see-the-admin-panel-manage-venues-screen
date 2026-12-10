import { useMutation } from "@tanstack/react-query";

/**
 * Admin is now hardcoded in the backend — claim/reset flows are removed.
 * These hooks are kept as no-ops so any stray import does not crash.
 */
export function useResetAndClaimAdmin() {
  return useMutation({
    mutationFn: async () => {
      // no-op: resetAndClaimAdmin backend method no longer exists
    },
  });
}

export function useRequestAdminRole() {
  return useMutation({
    mutationFn: async () => {
      // no-op: requestAdminRole backend method no longer exists
    },
  });
}
