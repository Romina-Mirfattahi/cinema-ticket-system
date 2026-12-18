import test from "node:test";
import assert from "node:assert/strict";
import { locationQuery, scheduleSelection } from "./showtimes.js";

const now = Date.parse("2030-01-01T00:00:00Z");
const shows = [
  { id: 1, province: "تهران", city: "تهران", cinema_id: 1, start_time: "2030-01-03T20:45:00Z" },
  { id: 2, province: "تهران", city: "تهران", cinema_id: 1, start_time: "2030-01-03T08:00:00Z" },
  { id: 3, province: "فارس", city: "شیراز", cinema_id: 2, start_time: "2030-01-02T08:00:00Z" },
  { id: 4, province: "تهران", city: "تهران", cinema_id: 3, start_time: "2030-01-05T08:00:00Z" },
  { id: 5, province: "تهران", city: "تهران", cinema_id: 1, start_time: "2029-01-02T08:00:00Z" },
];
test("schedule uses only local future dates, Tehran midnight and first real date", () => {
  const result = scheduleSelection(shows, { province: "تهران", city: "تهران" }, now);
  assert.deepEqual(result.days, ["2030-01-03", "2030-01-04", "2030-01-05"]);
  assert.equal(result.selectedDay, "2030-01-03");
  assert.deepEqual(result.visible.map(show => show.id), [2]);
  assert.deepEqual(result.cinemas.map(show => show.cinema_id), [1, 3]);
});
test("cinema change recovers invalid date and location change removes stale cinema", () => {
  const result = scheduleSelection(shows, { province: "تهران", city: "تهران", cinema: "3", day: "2030-01-03" }, now);
  assert.deepEqual(result.days, ["2030-01-05"]);
  assert.equal(result.selectedDay, "2030-01-05");
  const changed = scheduleSelection(shows, { province: "فارس", city: "شیراز", cinema: "3", day: result.selectedDay }, now);
  assert.equal(changed.selectedCinema, "");
  assert.deepEqual(changed.visible.map(show => show.id), [3]);
});
test("no local show stays empty without fallback and query encodes both locations", () => {
  assert.deepEqual(scheduleSelection(shows, { province: "گیلان", city: "رشت" }, now).visible, []);
  const query = new URLSearchParams(locationQuery({ province: "فارس", city: "شیراز" }));
  assert.equal(query.get("province"), "فارس");
  assert.equal(query.get("city"), "شیراز");
});
