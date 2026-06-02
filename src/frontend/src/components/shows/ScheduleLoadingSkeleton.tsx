import { Skeleton } from "@/components/ui/skeleton";

export default function ScheduleLoadingSkeleton() {
  return (
    <div className="space-y-6">
      {[1, 2, 3].map((day) => (
        <div key={day} className="space-y-3">
          {/* Day header */}
          <Skeleton className="h-6 w-32 bg-white/10" />

          {/* Show cards */}
          {[1, 2, 3].map((show) => (
            <div
              key={show}
              className="bg-white/5 border border-white/10 rounded-lg p-0"
            >
              <div className="flex gap-4">
                <Skeleton className="w-24 h-24 sm:w-32 sm:h-32 rounded-l-lg flex-shrink-0 bg-white/10" />
                <div className="flex-1 py-3 pr-3 space-y-2">
                  <Skeleton className="h-5 w-3/4 bg-white/10" />
                  <Skeleton className="h-4 w-full bg-white/10" />
                  <Skeleton className="h-4 w-2/3 bg-white/10" />
                  <div className="flex gap-2">
                    <Skeleton className="h-5 w-16 bg-white/10" />
                    <Skeleton className="h-5 w-16 bg-white/10" />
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
