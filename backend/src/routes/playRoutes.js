
import { Router } from "express";
import { prisma } from "../db.js";
import { parseId } from "../utils/ids.js";

const router = Router();

// Gets everything the frontend needs to display the current turn:
// the scene itself, its available choices, and whether it's an ending.
async function loadPlay(id) {

  // We fetch the playthrough together with its current scene and the choices
  // leaving that scene. Ordering by ID keeps the choices in a consistent order.
  const play = await prisma.playthrough.findUnique({
    where: { id },
    include: { currentScene: { include: { choicesOut: { orderBy: { id: "asc" } } } } },
  });

  // If the playthrough doesn't exist, there's nothing to load.
  if (!play) return null;

  // We separate the choices from the rest of the scene data.
  // The frontend gets the scene without the full choice objects,
  // and we send the choices separately with only the information it needs.
  const { choicesOut, ...scene } = play.currentScene;

  return {
    ...play,
    currentScene: scene,

    // The frontend uses this to know whether the player has reached an ending.
    isEnding: scene.isEnding,

    // Once the player reaches an ending, there are no more choices to display.
    // Otherwise, we only send the choice ID and label, since that's all
    // the player needs to see and select an option.
    choices: scene.isEnding ? [] : choicesOut.map(({ id, label }) => ({ id, label })),
  };
}


// Start a new playthrough of a story.
router.post("/", async (req, res) => {

  // Get the story ID from the request and make sure it's valid.
  const storyId = parseId(req.body?.storyId);
  if (!storyId) return res.status(400).json({ error: "storyId must be a story id" });

  // Before starting a playthrough, we need to make sure the story exists.
  const story = await prisma.story.findUnique({ where: { id: storyId } });
  if (!story) return res.status(404).json({ error: "story not found" });

  // Players should only be able to start stories that have been published.
  // Drafts can still exist in the database, but they shouldn't be playable.
  if (!story.published) {
    return res.status(409).json({
      error: "this story has not been published",
    });
  }

  // Every playable story needs a starting scene.
  // Without one, we wouldn't know where the player should begin.
  if (!story.startSceneId) return res.status(400).json({ error: "this story has no start scene" });

  // Create a new playthrough and set its current scene to the story's start scene.
  // Each playthrough is separate, so different players can have their own progress.
  const play = await prisma.playthrough.create({
    data: { storyId, currentSceneId: story.startSceneId },
  });

  // Return the newly created playthrough with all the scene information
  // formatted by loadPlay().
  res.status(201).json(await loadPlay(play.id));
});


// Get an existing playthrough and its current state.
router.get("/:id", async (req, res) => {

  // Validate the playthrough ID from the URL.
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid playthrough id" });

  // Load the current scene and its available choices.
  const play = await loadPlay(id);

  if (!play) return res.status(404).json({ error: "playthrough not found" });

  // Send the current state back to the frontend.
  res.json(play);
});


// Handle the player's decision and move them to the next scene.
router.post("/:id/choices", async (req, res) => {

  // First, validate the playthrough ID from the URL.
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid playthrough id" });

  // Get the choice selected by the player and validate its ID.
  const choiceId = parseId(req.body?.choiceId);
  if (!choiceId) return res.status(400).json({ error: "choiceId must be a choice id" });

  // Check that the playthrough exists before trying to update it.
  const play = await prisma.playthrough.findUnique({ where: { id } });
  if (!play) return res.status(404).json({ error: "playthrough not found" });

  // The selected choice must also exist in the database.
  const choice = await prisma.choice.findUnique({ where: { id: choiceId } });
  if (!choice) return res.status(404).json({ error: "choice not found" });

  // A player can only select a choice that belongs to their current scene.
  // We check this directly in the update query instead of checking it separately.
  //
  // This is important when two requests arrive at almost the same time:
  // once the first request changes the current scene, the second one
  // will no longer match the original currentSceneId and cannot advance again.
  const { count } = await prisma.playthrough.updateMany({
    where: { id, currentSceneId: choice.fromSceneId },
    data: { currentSceneId: choice.toSceneId },
  });

  // If no record was updated, the choice doesn't leave the current scene anymore.
  // This can happen if the player selected a choice from an older scene
  // or another request already moved the playthrough forward.
  if (count === 0) {
    return res.status(409).json({ error: "this choice does not leave the current scene" });
  }

  // The player's position has changed, so we load the playthrough again
  // to return the updated scene and its available choices.
  res.json(await loadPlay(id));
});

export default router;
