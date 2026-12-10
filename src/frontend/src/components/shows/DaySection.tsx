import type { Show } from "../../types/schedule";
import ShowCard from "./ShowCard";

interface DaySectionProps {
  day: string;
  shows: Show[];
  now: Date;
  onShowClick?: (show: Show) => void;
}

export default function DaySection({
  day,
  shows,
  now,
  onShowClick,
}: DaySectionProps) {
  if (!shows || shows.length === 0) return null;

  return (
    <section className="mb-6" aria-labelledby={`day-${day}`}>
      <h2
        id={`day-${day}`}
        className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3 px-1"
      >
        {day}
      </h2>
      <div className="flex flex-col gap-2">
        {shows.map((show, index) => (
          <ShowCard
            key={show.id || show.title}
            show={show}
            now={now}
            onClick={onShowClick ? () => onShowClick(show) : undefined}
            itemIndex={index}
          />
        ))}
      </div>
    </section>
  );
}
