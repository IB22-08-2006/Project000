import { Router } from "express";
import { prisma } from "../db.js";
import { parseId } from "../utils/ids.js";

const router = Router();

router.post("/scenes/:id/choices", async (req, res) => {
  const fromSceneId = parseId(req.params.id);
  if (!fromSceneId) return res.status(400).json({ error: "invalid scene id" });

  const { label, toSceneId: rawTarget } = req.body ?? {};
  if (typeof label !== "string" || label.trim() === "") {
    return res.status(400).json({ error: "label is required" });
  }
  const toSceneId = parseId(rawTarget);
  if (!toSceneId) return res.status(400).json({ error: "toSceneId must be a scene id" });

  const fromScene = await prisma.scene.findUnique({ where: { id: fromSceneId } });
  if (!fromScene) return res.status(404).json({ error: "scene not found" });

  const toScene = await prisma.scene.findUnique({ where: { id: toSceneId } });
  if (!toScene) return res.status(400).json({ error: "target scene does not exist" });

  // Rule 1: the schema allows any scene id here, so the story check is ours
  if (toScene.storyId !== fromScene.storyId) {
    return res.status(400).json({ error: "a choice can only lead to a scene of the same story" });
  }

  const choice = await prisma.choice.create({
    data: { label: label.trim(), fromSceneId, toSceneId },
  });
  res.status(201).json(choice);
});

router.patch("/choices/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid choice id" });

  const { label, toSceneId: rawTarget } = req.body ?? {};
  const data = {};
  if (label !== undefined) {
    if (typeof label !== "string" || label.trim() === "") {
      return res.status(400).json({ error: "label must be a non-empty string" });
    }
    data.label = label.trim();
  }
  if (rawTarget !== undefined) {
    data.toSceneId = parseId(rawTarget);
    if (!data.toSceneId) return res.status(400).json({ error: "toSceneId must be a scene id" });
  }

  const choice = await prisma.choice.findUnique({
    where: { id },
    include: { fromScene: true },
  });
  if (!choice) return res.status(404).json({ error: "choice not found" });

  if (data.toSceneId) {
    const toScene = await prisma.scene.findUnique({ where: { id: data.toSceneId } });
    if (!toScene) return res.status(400).json({ error: "target scene does not exist" });
    // Rule 1 again: a new target must stay in the same story
    if (toScene.storyId !== choice.fromScene.storyId) {
      return res.status(400).json({ error: "a choice can only lead to a scene of the same story" });
    }
  }

  const updated = await prisma.choice.update({ where: { id }, data });
  res.json(updated);
});

router.delete("/choices/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "invalid choice id" });
  }
  const existing = await prisma.choice.findUnique({
    where: { id },
  });
  if (!existing) {
    return res.status(404).json({ error: "choice not found" });
  }
  await prisma.choice.delete({ where: { id } });
  return res.status(204).end();
});
//changed the initial delete because it wasn't safe. This avoids relying on Prisma throwing P2025 for a normal not-found case.

export default router;
