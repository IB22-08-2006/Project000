
import test from "node:test";
import assert from "node:assert/strict";
import { checkGraph } from "../../src/services/graph.js";

// A small example story used by all the tests.
// Scene 1 is the starting point, scene 2 is a normal scene,
// and scene 3 is an ending.
const scenes = [
  { id: 1, title: "Start", isEnding: false },
  { id: 2, title: "Middle", isEnding: false },
  { id: 3, title: "Ending", isEnding: true },
];


// Check that a correctly connected story passes validation.
test("all scenes are reachable and non-ending scenes have exits", () => {
  // The player can move from Start to Middle and then to Ending.
  const choices = [
    { fromSceneId: 1, toSceneId: 2 },
    { fromSceneId: 2, toSceneId: 3 },
  ];

  const result = checkGraph(1, scenes, choices);

  // Nothing should be unreachable, and there shouldn't be any dead ends.
  assert.deepEqual(result.unreachable, []);
  assert.deepEqual(result.deadEnds, []);
});


// Check that the validator detects scenes that cannot be reached.
test("reports a scene that cannot be reached from the start", () => {
  // There is no connection leading to scene 3, so the player
  // has no way of reaching it from the starting scene.
  const choices = [
    { fromSceneId: 1, toSceneId: 2 },
  ];

  const result = checkGraph(1, scenes, choices);

  // Scene 3 should be reported as unreachable.
  assert.deepEqual(result.unreachable.map((s) => s.id), [3]);
});


// Check that a normal scene cannot be left without any available choices.
test("reports a non-ending scene with no outgoing choice", () => {
  const choices = [
    { fromSceneId: 1, toSceneId: 2 },
  ];

  // Scene 2 can be reached, but there is no choice leading out of it.
  // Since it's not marked as an ending, the validator should report it.
  const result = checkGraph(1, scenes, choices);

  assert.deepEqual(result.deadEnds.map((s) => s.id), [2]);
});


// A story without a starting scene cannot be navigated by the player.
test("a missing start scene makes every scene unreachable", () => {
  // With no starting point, there is no way to determine
  // how the player is supposed to enter the story.
  const result = checkGraph(null, scenes, []);

  // Every scene should be reported because none can be reached.
  assert.deepEqual(result.unreachable.map((s) => s.id), [1, 2, 3]);
});


// Ending scenes are allowed to have no choices because they're
// supposed to be the final point of a story.
test("an ending scene is allowed to have no outgoing choice", () => {
  const choices = [
    { fromSceneId: 1, toSceneId: 2 },
    { fromSceneId: 2, toSceneId: 3 },
  ];

  const result = checkGraph(1, scenes, choices);

  // All scenes are reachable, and scene 3 is not considered a dead end
  // because it is explicitly marked as an ending.
  assert.deepEqual(result.unreachable, []);
  assert.deepEqual(result.deadEnds, []);
});
