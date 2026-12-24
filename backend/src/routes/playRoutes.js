import { Router } from "express";
import { prisma } from "../db.js";
import { parseId } from "../utils/ids.js";

const router = Router();

// What the player needs to render a turn: the scene, whether it ends the story, and the way out
async function loadPlay(id) {
  const play = await prisma.playthrough.findUnique({
    where: { id },
    include: { currentScene: { include: { choicesOut: { orderBy: { id: "asc" } } } } },
  });
  if (!play) return null;

  const { choicesOut, ...scene } = play.currentScene;
  return {
    ...play,
    currentScene: scene,
    isEnding: scene.isEnding,
    choices: scene.isEnding ? [] : choicesOut.map(({ id, label }) => ({ id, label })),
  };
}

router.post("/", async (req, res) => {
  const storyId = parseId(req.body?.storyId);
  if (!storyId) return res.status(400).json({ error: "storyId must be a story id" });

  const story = await prisma.story.findUnique({ where: { id: storyId } });
  if (!story) return res.status(404).json({ error: "story not found" });

  if (!story.published) {
  return res.status(409).json({
    error: "this story has not been published",
  });
}

  if (!story.startSceneId) return res.status(400).json({ error: "this story has no start scene" });

  const play = await prisma.playthrough.create({
    data: { storyId, currentSceneId: story.startSceneId },
  });
  res.status(201).json(await loadPlay(play.id));
});

router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid playthrough id" });

  const play = await loadPlay(id);
  if (!play) return res.status(404).json({ error: "playthrough not found" });
  res.json(play);
});

router.post("/:id/choices", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid playthrough id" });
  const choiceId = parseId(req.body?.choiceId);
  if (!choiceId) return res.status(400).json({ error: "choiceId must be a choice id" });

  const play = await prisma.playthrough.findUnique({ where: { id } });
  if (!play) return res.status(404).json({ error: "playthrough not found" });

  const choice = await prisma.choice.findUnique({ where: { id: choiceId } });
  if (!choice) return res.status(404).json({ error: "choice not found" });

  // Rule 2: only a choice leaving the current scene can move the player.
  // The scene check is in the where clause, so two requests at once cannot both advance.
  const { count } = await prisma.playthrough.updateMany({
    where: { id, currentSceneId: choice.fromSceneId },
    data: { currentSceneId: choice.toSceneId },
  });
  if (count === 0) {
    return res.status(409).json({ error: "this choice does not leave the current scene" });
  }

  res.json(await loadPlay(id));
});

export default router;
