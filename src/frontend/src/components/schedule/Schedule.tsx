import { useEffect, useState } from "react";
import type { Show } from "../../types/schedule";
import { groupShowsByDay } from "../../utils/scheduleGrouping";
import DaySection from "../shows/DaySection";

interface ScheduleProps {
  shows: Show[];
  onShowClick?: (show: Show) => void;
}

export default function Schedule({ shows, onShowClick }: ScheduleProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const grouped = groupShowsByDay(shows);
  const days = Object.keys(grouped);

  if (days.length === 0 || days.every((d) => grouped[d].length === 0)) {
    return (
      <div className="text-center py-12" data-ocid="schedule.empty_state">
        <p className="text-muted-foreground text-sm">No shows scheduled.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {days.map((day) => (
        <DaySection
          key={day}
          day={day}
          shows={grouped[day]}
          now={now}
          onShowClick={onShowClick}
        />
      ))}
    </div>
  );
}
