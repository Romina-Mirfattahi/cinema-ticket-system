import { tehranInput } from "./time.js";

export function normalize(value = "") {
  return String(value).replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\s]+/g, " ").trim().toLowerCase();
}

export function genresOf(value) {
  return String(value || "").split(/[،,|/]+/).map(s => s.trim()).filter(Boolean);
}

export function matchingShows(shows, filters, now = Date.now()) {
  return shows.filter(show =>
    Date.parse(show.start_time) > now &&
    (!filters.city || show.city === filters.city) &&
    (!filters.province || show.province === filters.province) &&
    (!filters.cinema || String(show.cinema_id) === filters.cinema) &&
    (!filters.date || tehranInput(show.start_time).slice(0, 10) === filters.date) &&
    (!filters.price || Number(show.price) <= Number(filters.price))
  );
}

export function matchingMovies(movies, shows, filters) {
  const available = new Set(shows.map(s => s.movie));
  const needsShow = filters.city || filters.cinema || filters.date || filters.price || filters.onlyAvailable;
  const query = normalize(filters.query);
  return movies.filter(movie =>
    (!query || normalize(movie.title + " " + movie.genre).includes(query)) &&
    (!filters.genre || genresOf(movie.genre).some(g => normalize(g) === normalize(filters.genre))) &&
    (!needsShow || available.has(movie.id))
  );
}

export function priceLabel(amount) {
  return Number(amount).toLocaleString("fa-IR") + " تومان";
}
