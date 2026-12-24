import test from "node:test";
import assert from "node:assert/strict";
import { parseId } from "../../src/utils/ids.js";
 
test("parseId accepts a positive integer", () => {
  assert.equal(parseId("12"), 12);
  assert.equal(parseId(7), 7);
});
 
test("parseId rejects invalid IDs", () => {
  for (const value of ["0", "-1", "1.5", "abc", "", null, undefined]) {
    assert.equal(parseId(value), null);
  }
});

