import test from "node:test";
import assert from "node:assert/strict";
import { readStory } from "../../src/services/storyService.js";
import { readScene } from "../../src/services/sceneService.js";
 
test("readStory trims a valid title", () => {
  assert.deepEqual(readStory({ title: "  My Story  " }), {
    data: { title: "My Story" },
  });
});
 
test("readStory rejects an empty title", () => {
  assert.equal(readStory({ title: "   " }).error, "title is required");
});
 
test("readStory rejects a title longer than 200 characters", () => {
  assert.equal(
    readStory({ title: "x".repeat(201) }).error,
    "title must be at most 200 characters"
  );
});
 
test("readScene trims title and accepts ending boolean", () => {
  assert.deepEqual(
    readScene({ title: "  The End  ", body: "Finished", isEnding: true }),
    { data: { title: "The End", body: "Finished", isEnding: true } }
  );
});
 
test("readScene rejects non-boolean isEnding", () => {
  assert.equal(
    readScene({ title: "Scene", isEnding: "yes" }).error,
    "isEnding must be a boolean"
  );
});
