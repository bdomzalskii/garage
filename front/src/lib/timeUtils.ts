/** "HH:mm" → total minutes from midnight */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** total minutes from midnight → "HH:mm" */
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

/** Snap minutes down to nearest 15-min boundary */
export function snapToFloor15(minutes: number): number {
  return Math.floor(minutes / 15) * 15;
}

/** Format duration in minutes → "1h 30min" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

/** Position of a time as a % of the open→close range */
export function timeToPercent(
  time: string,
  openTime: string,
  closeTime: string
): number {
  const total = timeToMinutes(closeTime) - timeToMinutes(openTime);
  const offset = timeToMinutes(time) - timeToMinutes(openTime);
  return Math.max(0, Math.min(100, (offset / total) * 100));
}

/** Build the calendar grid (Mon→Sun, 6 rows max) for a given month */
export function buildCalendarGrid(year: number, month: number): Date[] {
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const startDow = firstDay.getDay(); // 0=Sun
  const mondayOffset = startDow === 0 ? 6 : startDow - 1;

  const days: Date[] = [];

  for (let i = mondayOffset - 1; i >= 0; i--) {
    days.push(new Date(year, month - 1, -i));
  }
  for (let d = 1; d <= lastDay.getDate(); d++) {
    days.push(new Date(year, month - 1, d));
  }
  const tail = days.length % 7;
  if (tail > 0) {
    for (let i = 1; i <= 7 - tail; i++) {
      days.push(new Date(year, month, i));
    }
  }
  return days;
}

/** "YYYY-MM-DD" from a Date (local timezone) */
export function dateToString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Build ISO datetime string from date + time */
export function toISODateTime(date: string, time: string): string {
  return `${date}T${time}:00`;
}

/** Current time as total minutes from midnight */
export function nowMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

/** Is the given "YYYY-MM-DD" string today? */
export function isToday(dateStr: string): boolean {
  return dateStr === dateToString(new Date());
}
