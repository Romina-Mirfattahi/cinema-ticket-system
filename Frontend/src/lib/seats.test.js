import test from "node:test";
import assert from "node:assert/strict";
import { selectionTotal } from "./seats.js";

test("mixed seat prices sum without floating point drift", () => {
  assert.equal(selectionTotal([{ unit_price: "100.10" }, { unit_price: "125.20" }, { unit_price: "50.50" }]), 275.8);
  assert.equal(selectionTotal([]), 0);
});
