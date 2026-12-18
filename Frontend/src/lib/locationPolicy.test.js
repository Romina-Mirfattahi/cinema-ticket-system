import test from "node:test";
import assert from "node:assert/strict";
import { requiresCustomerCity } from "./locationPolicy.js";

test("admin accounts skip required location regardless of login route or token response shape", () => {
  assert.equal(requiresCustomerCity(true, { role: "admin" }), false);
  assert.equal(requiresCustomerCity(true, { is_staff: true }), false);
  assert.equal(requiresCustomerCity(true, { is_superuser: true }), false);
  assert.equal(requiresCustomerCity(true, { role: "user", is_staff: false }), true);
  assert.equal(requiresCustomerCity(false, null), false);
});
