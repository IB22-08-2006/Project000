
import test from "node:test";
import assert from "node:assert/strict";
import { readStory } from "../../src/services/storyService.js";
import { readScene } from "../../src/services/sceneService.js";


// Check that story titles are cleaned up before being saved.
test("readStory trims a valid title", () => {
  // Extra spaces at the beginning and end shouldn't be stored.
  assert.deepEqual(readStory({ title: "  My Story  " }), {
    data: { title: "My Story" },
  });
});


// A story cannot be created with an empty title.
test("readStory rejects an empty title", () => {
  // Even if the value contains spaces, it still counts as empty.
  assert.equal(readStory({ title: "   " }).error, "title is required");
});


// Make sure titles stay within the 200-character limit.
test("readStory rejects a title longer than 200 characters", () => {
  // repeat() generates a string with 201 characters for this test.
  assert.equal(
    readStory({ title: "x".repeat(201) }).error,
    "title must be at most 200 characters"
  );
});


// Check that scene data is cleaned up and that ending scenes are accepted.
test("readScene trims title and accepts ending boolean", () => {
  // The title should be trimmed, while the body and ending status
  // should be preserved as provided.
  assert.deepEqual(
    readScene({ title: "  The End  ", body: "Finished", isEnding: true }),
    { data: { title: "The End", body: "Finished", isEnding: true } }
  );
});


// isEnding must be a boolean because it determines whether a scene
// is treated as the end of the story.
test("readScene rejects non-boolean isEnding", () => {
  // Strings like "yes" or "true" are not accepted as boolean values.
  assert.equal(
    readScene({ title: "Scene", isEnding: "yes" }).error,
    "isEnding must be a boolean"
  );
});
