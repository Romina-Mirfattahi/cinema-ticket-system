import { matchingShows } from "./discovery.js";
import { tehranInput } from "./time.js";

export function locationQuery({ province, city }) {
  return city ? `&province=${encodeURIComponent(province)}&city=${encodeURIComponent(city)}` : "";
}

export function scheduleSelection(shows, { province, city, cinema = "", day = "" }, now = Date.now()) {
  const local = matchingShows(shows, { province, city }, now);
  const cinemas = [...new Map(local.map(show => [show.cinema_id, show])).values()];
  const selectedCinema = cinemas.some(show => String(show.cinema_id) === cinema) ? cinema : "";
  const filtered = matchingShows(local, { cinema: selectedCinema }, now);
  const days = [...new Set(filtered.map(show => tehranInput(show.start_time).slice(0, 10)))].sort();
  const selectedDay = days.includes(day) ? day : days[0] || "";
  return { local, cinemas, selectedCinema, days, selectedDay,
    visible: selectedDay ? matchingShows(filtered, { date: selectedDay }, now) : [] };
}
