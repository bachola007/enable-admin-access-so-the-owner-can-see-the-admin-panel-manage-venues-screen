import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useActor } from "./useActor";
import type { BackendActor } from "./useActor";

/** Wait up to maxMs for actor to become non-null, polling every intervalMs */
async function waitForActor(
  getActor: () => BackendActor | null,
  maxMs = 5000,
  intervalMs = 500,
): Promise<BackendActor> {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    const a = getActor();
    if (a) return a;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error("Connecting to backend… Please wait a moment and try again.");
}

export function useResetAndClaimAdmin() {
  const { actor } = useActor();
  const actorRef = useRef<BackendActor | null>(actor);
  actorRef.current = actor;

  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const resolvedActor = await waitForActor(() => actorRef.current);
      // resetAndClaimAdmin returns void; any backend error surfaces as a thrown exception
      await resolvedActor.resetAndClaimAdmin();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["isAdmin"] });
    },
    onError: (error) => {
      console.error("[Admin] resetAndClaim failed:", error);
    },
  });
}

export function useRequestAdminRole() {
  const { actor } = useActor();
  const actorRef = useRef<BackendActor | null>(actor);
  actorRef.current = actor;

  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const resolvedActor = await waitForActor(() => actorRef.current);
      // requestAdminRole returns void; any backend error surfaces as a thrown exception
      await resolvedActor.requestAdminRole();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["isAdmin"] });
    },
    onError: (error) => {
      console.error("[Admin] requestAdminRole failed:", error);
    },
  });
}
