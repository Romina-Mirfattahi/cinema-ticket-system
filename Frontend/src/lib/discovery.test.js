import assert from "node:assert/strict";
import test from "node:test";
import { matchingMovies, matchingShows, normalize } from "./discovery.js";

const movies = [
  { id: 1, title: "يك فیلم", genre: "درام، کمدی" },
  { id: 2, title: "فیلم دوم", genre: "درام" },
];
const now = Date.parse("2026-12-10T12:00:00Z");
const shows = [
  { movie: 1, city: "تهران", cinema_id: 7, price: "100000.00", start_time: "2026-12-10T21:00:00Z" },
  { movie: 2, city: "شیراز", cinema_id: 8, price: "200000.00", start_time: "2026-12-11T12:00:00Z" },
  { movie: 1, city: "تهران", cinema_id: 7, price: "50000.00", start_time: "2026-12-09T12:00:00Z" },
];

test("Persian search normalizes Arabic letters, whitespace and half spaces", () => {
  assert.equal(normalize(" يك  فيلم "), "یک فیلم");
  assert.equal(normalize("علمی‌تخیلی"), normalize("علمی تخیلی"));
  assert.deepEqual(matchingMovies(movies, [], { query: "یک فیلم" }).map(m => m.id), [1]);
});

test("filters match the same future show and use the Tehran date across midnight", () => {
  const filters = { city: "تهران", cinema: "7", date: "2026-12-11", price: "100000", genre: "کمدی" };
  const selected = matchingShows(shows, filters, now);
  assert.equal(selected.length, 1);
  assert.equal(selected[0], shows[0]);
  assert.deepEqual(matchingMovies(movies, selected, filters).map(m => m.id), [1]);
  assert.equal(matchingShows(shows, { ...filters, price: "99999" }, now).length, 0);
  assert.equal(matchingShows(shows, { ...filters, cinema: "8" }, now).length, 0);
});

test("catalog keeps films without shows until availability is requested", () => {
  assert.equal(matchingMovies(movies, [], {}).length, 2);
  assert.equal(matchingMovies(movies, [], { onlyAvailable: true }).length, 0);
  assert.equal(matchingMovies(movies, [], { city: "تهران" }).length, 0);
  assert.equal(matchingMovies(movies, [], { genre: "کمدی" }).length, 1);
});
