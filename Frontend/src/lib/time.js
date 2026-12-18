const timeZone = "Asia/Tehran";

export function displayTime(iso) {
  return new Date(iso).toLocaleString("fa-IR", { timeZone, dateStyle: "medium", timeStyle: "short" });
}

export function tehranInput(iso) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}

export function fromTehran(input) {
  const wallTime = Date.parse(input + "Z");
  const offset = Date.parse(tehranInput(wallTime) + "Z") - wallTime;
  return new Date(wallTime - offset).toISOString();
}

export function remaining(booking, now, received) {
  if (booking.status !== "pending" || !booking.expires_at) return 0;
  const serverNow = Date.parse(booking.server_time) + now - received;
  return Math.max(0, Math.ceil((Date.parse(booking.expires_at) - serverNow) / 1000));
}

export function countdown(seconds) {
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}
