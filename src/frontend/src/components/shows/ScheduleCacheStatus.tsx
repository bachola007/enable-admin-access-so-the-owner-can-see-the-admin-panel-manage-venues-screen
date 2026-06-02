import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Clock, Database, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

interface ScheduleCacheStatusProps {
  cacheAge: string | null;
}

export default function ScheduleCacheStatus({
  cacheAge,
}: ScheduleCacheStatusProps) {
  const queryClient = useQueryClient();
  const [cacheInfo, setCacheInfo] = useState<{
    showCount: number;
    timestamp: string | null;
  }>({ showCount: 0, timestamp: null });

  // biome-ignore lint/correctness/useExhaustiveDependencies: cacheAge is intentional dep to re-read cache when it changes
  useEffect(() => {
    try {
      const cached = localStorage.getItem("schedule-cache");
      if (cached) {
        const { shows, timestamp } = JSON.parse(cached);
        setCacheInfo({
          showCount: shows?.length || 0,
          timestamp: timestamp ? new Date(timestamp).toLocaleString() : null,
        });
      }
    } catch (e) {
      console.warn("[ScheduleCacheStatus] Error reading cache info:", e);
    }
  }, [cacheAge]);

  const handleRefresh = () => {
    console.log("[ScheduleCacheStatus] Manual refresh triggered");
    queryClient.invalidateQueries({ queryKey: ["schedule"] });
  };

  return (
    <Alert className="bg-yellow-500/10 border-yellow-500/30 mb-4">
      <AlertCircle className="h-4 w-4 text-yellow-500" />
      <AlertTitle className="text-yellow-200 flex items-center gap-2">
        <Database className="w-4 h-4" />
        Using Cached Data
      </AlertTitle>
      <AlertDescription className="mt-2 space-y-2">
        <div className="text-sm text-yellow-200/90">
          <p>
            Unable to fetch latest schedule from API. Showing cached data
            {cacheAge ? ` from ${cacheAge}` : ""}.
          </p>
          {cacheInfo.showCount > 0 && (
            <p className="text-xs mt-1 opacity-80">
              {cacheInfo.showCount} shows cached • Last updated:{" "}
              {cacheInfo.timestamp || "Unknown"}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            className="bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-200 border-yellow-500/30 touch-manipulation"
          >
            <RefreshCw className="w-3 h-3 mr-1" />
            Retry
          </Button>
          <span className="text-xs text-yellow-200/60">
            Check browser console for detailed logs
          </span>
        </div>
      </AlertDescription>
    </Alert>
  );
}
