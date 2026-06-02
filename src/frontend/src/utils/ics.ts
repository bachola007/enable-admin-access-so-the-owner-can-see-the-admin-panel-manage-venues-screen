import type { Show } from "@/types/schedule";

export function generateICS(show: Show) {
  const now = new Date();
  const startDate = show.startTime;
  const endDate = show.endTime;

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mawalking Radio//Show Schedule//EN",
    "BEGIN:VEVENT",
    `UID:${show.id}@mawalkingradio.app`,
    `DTSTAMP:${formatICSDate(now)}`,
    `DTSTART:${formatICSDate(startDate)}`,
    `DTEND:${formatICSDate(endDate)}`,
    `SUMMARY:${show.title}`,
    `DESCRIPTION:${show.description}`,
    "LOCATION:Mawalking Radio - https://www.mawalkingradio.app",
    show.isRecurring
      ? `RRULE:FREQ=WEEKLY;BYDAY=${getDayAbbreviation(show.day)}`
      : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");

  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${show.title.replace(/\s+/g, "_")}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatICSDate(date: Date): string {
  return `${date.toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;
}

function getDayAbbreviation(day: string): string {
  const dayMap: { [key: string]: string } = {
    Sunday: "SU",
    Monday: "MO",
    Tuesday: "TU",
    Wednesday: "WE",
    Thursday: "TH",
    Friday: "FR",
    Saturday: "SA",
  };
  return dayMap[day] || "MO";
}
