import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useActor } from "./useActor";

export function useAdminRole() {
  const { actor, isFetching: actorFetching } = useActor();
  const queryClient = useQueryClient();

  // When actor becomes available after being null, invalidate so we re-fetch
  useEffect(() => {
    if (actor && !actorFetching) {
      queryClient.invalidateQueries({ queryKey: ["isAdmin"] });
    }
  }, [actor, actorFetching, queryClient]);

  const isActorReady = !!actor && !actorFetching;

  const [timedOut, setTimedOut] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isActorReady && !timedOut) {
      timeoutRef.current = setTimeout(() => setTimedOut(true), 10_000);
    }
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [isActorReady, timedOut]);

  const query = useQuery<boolean>({
    queryKey: ["isAdmin"],
    queryFn: async () => {
      if (!actor) {
        return Promise.reject(new Error("actor_not_ready"));
      }
      try {
        const result = await actor.isCallerAdmin();
        return result;
      } catch (error) {
        console.warn("[Admin] Failed to check admin status:", error);
        // Don't throw — return false so UI doesn't hang forever
        return false;
      }
    },
    enabled: isActorReady && !timedOut,
    staleTime: 0,
    // Poll every 2s until we have a confirmed answer, then stop
    refetchInterval: (q) => {
      if (q.state.status === "success") return false;
      return 2000;
    },
    retry: (failureCount, error) => {
      if (error instanceof Error && error.message === "actor_not_ready") {
        return failureCount < 15; // keep retrying for ~30s
      }
      return false; // other errors: don't retry (we return false above anyway)
    },
    retryDelay: 2000,
  });

  useEffect(() => {
    if (query.data !== undefined && timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
  }, [query.data]);

  // isLoading = actor not yet ready OR first query attempt still in-flight
  // We cap "loading" at 10s: if actor is ready but query never succeeded in 10s,
  // we surface a backend-unavailable state instead of spinning forever.
  const isLoading =
    !timedOut &&
    (actorFetching ||
      !isActorReady ||
      (query.fetchStatus === "fetching" && query.data === undefined));

  // backendUnavailable: actor ready, not currently fetching, but still no data
  const backendUnavailable =
    timedOut ||
    (isActorReady &&
      query.fetchStatus === "idle" &&
      query.status === "error" &&
      !(
        query.error instanceof Error &&
        query.error.message === "actor_not_ready"
      ));

  const retryAdminCheck = () => {
    setTimedOut(false);
  };

  return {
    isAdmin: query.data === true,
    isLoading,
    isFetched: isActorReady && query.status === "success",
    backendUnavailable,
    refetch: query.refetch,
    retryAdminCheck,
  };
}
