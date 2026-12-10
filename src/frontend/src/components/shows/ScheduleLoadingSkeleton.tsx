import { Skeleton } from "@/components/ui/skeleton";

export default function ScheduleLoadingSkeleton() {
  return (
    <div className="space-y-6" data-ocid="schedule.loading_state">
      {[1, 2, 3].map((day) => (
        <div key={day} className="space-y-3">
          {/* Day header */}
          <Skeleton className="h-6 w-32 bg-muted/40" />

          {/* Show cards */}
          {[1, 2, 3].map((show) => (
            <div
              key={show}
              className="bg-card/40 border border-border rounded-lg p-0"
            >
              <div className="flex gap-4">
                <Skeleton className="w-24 h-24 sm:w-32 sm:h-32 rounded-l-lg flex-shrink-0 bg-muted/40" />
                <div className="flex-1 py-3 pr-3 space-y-2">
                  <Skeleton className="h-5 w-3/4 bg-muted/40" />
                  <Skeleton className="h-4 w-full bg-muted/40" />
                  <Skeleton className="h-4 w-2/3 bg-muted/40" />
                  <div className="flex gap-2">
                    <Skeleton className="h-5 w-16 bg-muted/40" />
                    <Skeleton className="h-5 w-16 bg-muted/40" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
