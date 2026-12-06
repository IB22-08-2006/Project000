import { Router } from "express";
import { prisma } from "../db.js";
import { parseId } from "../utils/ids.js";

const router = Router();

// Returns { data } or { error }. With partial, missing fields are left out (PATCH).
export function readScene(body, partial = false) {
  const data = {};
  const { title, body: text, isEnding } = body ?? {};

  if (title !== undefined || !partial) {
    if (typeof title !== "string" || title.trim() === "") return { error: "title is required" };
    if (title.length > 200) return { error: "title must be at most 200 characters" };
    data.title = title.trim();
  }
  if (text !== undefined) {
    if (typeof text !== "string") return { error: "body must be a string" };
    data.body = text;
  }
  if (isEnding !== undefined) {
    if (typeof isEnding !== "boolean") return { error: "isEnding must be a boolean" };
    data.isEnding = isEnding;
  }
  return { data };
}

router.get("/stories/:storyId/scenes", async (req, res) => {
  const storyId = parseId(req.params.storyId);
  if (!storyId) return res.status(400).json({ error: "invalid story id" });

  const story = await prisma.story.findUnique({ where: { id: storyId } });
  if (!story) return res.status(404).json({ error: "story not found" });

  const scenes = await prisma.scene.findMany({ where: { storyId }, orderBy: { id: "asc" } });
  res.json(scenes);
});

router.post("/stories/:storyId/scenes", async (req, res) => {
  const storyId = parseId(req.params.storyId);
  if (!storyId) return res.status(400).json({ error: "invalid story id" });

  const { data, error } = readScene(req.body);
  if (error) return res.status(400).json({ error });

  const story = await prisma.story.findUnique({ where: { id: storyId } });
  if (!story) return res.status(404).json({ error: "story not found" });

  const scene = await prisma.scene.create({ data: { ...data, storyId } });
  res.status(201).json(scene);
});

router.get("/scenes/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid scene id" });

  const scene = await prisma.scene.findUnique({
    where: { id },
    include: { choicesOut: { orderBy: { id: "asc" } } },
  });
  if (!scene) return res.status(404).json({ error: "scene not found" });
  res.json(scene);
});

router.patch("/scenes/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid scene id" });

  const { data, error } = readScene(req.body, true);
  if (error) return res.status(400).json({ error });

  const scene = await prisma.scene.update({ where: { id }, data });
  res.json(scene);
});

router.delete("/scenes/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid scene id" });

  // Deleting a target would silently remove choices written in other scenes,
  // so we refuse and say which ones. A choice looping back on this scene goes with it.
  const incoming = await prisma.choice.findMany({
    where: { toSceneId: id, NOT: { fromSceneId: id } },
    include: { fromScene: true },
    orderBy: { id: "asc" },
  });
  if (incoming.length > 0) {
    return res.status(409).json({
      error: "this scene cannot be deleted while choices lead to it",
      details: {
        incomingChoices: incoming.map((c) => ({
          id: c.id,
          label: c.label,
          fromScene: { id: c.fromScene.id, title: c.fromScene.title },
        })),
      },
    });
  }

  await prisma.scene.delete({ where: { id } });
  res.status(204).end();
});

export default router;
