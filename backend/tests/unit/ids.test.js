
import test from "node:test";
import assert from "node:assert/strict";
import { parseId } from "../../src/utils/ids.js";

// Check that valid positive integers are accepted.
// IDs can arrive as strings from URL parameters or as numbers from the request body.
test("parseId accepts a positive integer", () => {
  assert.equal(parseId("12"), 12);
  assert.equal(parseId(7), 7);
});


// Make sure invalid values are rejected instead of being used in database queries.
test("parseId rejects invalid IDs", () => {

  // IDs must be positive integers, so zero, negative numbers,
  // decimals and non-numeric values should all return null.
  for (const value of ["0", "-1", "1.5", "abc", "", null, undefined]) {
    assert.equal(parseId(value), null);
  }
});
