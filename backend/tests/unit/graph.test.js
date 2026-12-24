import test from "node:test";
import assert from "node:assert/strict";
import { checkGraph } from "../../src/services/graph.js";
 
const scenes = [
  { id: 1, title: "Start", isEnding: false },
  { id: 2, title: "Middle", isEnding: false },
  { id: 3, title: "Ending", isEnding: true },
];
 
test("all scenes are reachable and non-ending scenes have exits", () => {
  const choices = [
    { fromSceneId: 1, toSceneId: 2 },
    { fromSceneId: 2, toSceneId: 3 },
  ];
 
  const result = checkGraph(1, scenes, choices);
  assert.deepEqual(result.unreachable, []);
  assert.deepEqual(result.deadEnds, []);
});
 
test("reports a scene that cannot be reached from the start", () => {
  const choices = [
    { fromSceneId: 1, toSceneId: 2 },
  ];
 
  const result = checkGraph(1, scenes, choices);
  assert.deepEqual(result.unreachable.map((s) => s.id), [3]);
});
 
test("reports a non-ending scene with no outgoing choice", () => {
  const choices = [
    { fromSceneId: 1, toSceneId: 2 },
  ];
 
  const result = checkGraph(1, scenes, choices);
  assert.deepEqual(result.deadEnds.map((s) => s.id), [2]);
});
 
test("a missing start scene makes every scene unreachable", () => {
  const result = checkGraph(null, scenes, []);
  assert.deepEqual(result.unreachable.map((s) => s.id), [1, 2, 3]);
});
 

test("an ending scene is allowed to have no outgoing choice", () => {
  const choices = [
    { fromSceneId: 1, toSceneId: 2 },
    { fromSceneId: 2, toSceneId: 3 },
  ];

  const result = checkGraph(1, scenes, choices);

  assert.deepEqual(result.unreachable, []);
  assert.deepEqual(result.deadEnds, []);
});

