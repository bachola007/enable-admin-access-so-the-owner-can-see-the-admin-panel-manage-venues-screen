import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Database, RefreshCw } from "lucide-react";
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
    <Alert
      className="bg-warning/10 border-warning/30 mb-4"
      data-ocid="schedule.cache_status"
    >
      <AlertCircle className="h-4 w-4 text-warning" />
      <AlertTitle className="text-warning flex items-center gap-2">
        <Database className="w-4 h-4" />
        Using Cached Data
      </AlertTitle>
      <AlertDescription className="mt-2 space-y-2">
        <div className="text-sm text-warning/90">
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
            className="bg-warning/20 hover:bg-warning/30 text-warning border-warning/30 touch-manipulation"
            data-ocid="schedule.cache_status.refresh_button"
          >
            <RefreshCw className="w-3 h-3 mr-1" />
            Retry
          </Button>
          <span className="text-xs text-warning/80">
            Check browser console for detailed logs
          </span>
        </div>
      </AlertDescription>
    </Alert>
  );
}
