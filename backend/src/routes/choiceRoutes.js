
import { Router } from "express";
import { prisma } from "../db.js";
import { parseId } from "../utils/ids.js";

const router = Router();

// Create a new choice starting from a specific scene.
router.post("/scenes/:id/choices", async (req, res) => {

  // The scene ID comes from the URL, so we parse it before using it.
  const fromSceneId = parseId(req.params.id);
  if (!fromSceneId) return res.status(400).json({ error: "invalid scene id" });

  // We need a label for the choice and the ID of the scene it should lead to.
  // Using ?? {} also prevents errors if the request body is missing.
  const { label, toSceneId: rawTarget } = req.body ?? {};

  // A choice needs a proper label. We also trim it so we don't save
  // labels containing only spaces or unnecessary whitespace.
  if (typeof label !== "string" || label.trim() === "") {
    return res.status(400).json({ error: "label is required" });
  }

  // Parse the destination scene ID just like we did with the starting scene.
  const toSceneId = parseId(rawTarget);
  if (!toSceneId) return res.status(400).json({ error: "toSceneId must be a scene id" });

  // Before creating the choice, we check that the starting scene actually exists.
  const fromScene = await prisma.scene.findUnique({ where: { id: fromSceneId } });
  if (!fromScene) return res.status(404).json({ error: "scene not found" });

  // We also need to make sure the scene we're trying to navigate to exists.
  const toScene = await prisma.scene.findUnique({ where: { id: toSceneId } });
  if (!toScene) return res.status(400).json({ error: "target scene does not exist" });

  // A choice should never send the player into a completely different story.
  // The database schema doesn't enforce this relationship, so we check it here.
  if (toScene.storyId !== fromScene.storyId) {
    return res.status(400).json({ error: "a choice can only lead to a scene of the same story" });
  }

  // Everything is valid, so we can finally create the choice in the database.
  const choice = await prisma.choice.create({
    data: { label: label.trim(), fromSceneId, toSceneId },
  });

  // 201 means the choice was successfully created.
  res.status(201).json(choice);
});


// Update an existing choice.
// We use PATCH because the client can send only the fields it wants to change.
router.patch("/choices/:id", async (req, res) => {

  // First, check that the choice ID from the URL is valid.
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid choice id" });

  // Both fields are optional here because we don't necessarily need
  // to update the label and destination at the same time.
  const { label, toSceneId: rawTarget } = req.body ?? {};

  // We build this object dynamically, adding only the fields
  // that were actually included in the request.
  const data = {};

  // If a new label was provided, make sure it's a non-empty string.
  if (label !== undefined) {
    if (typeof label !== "string" || label.trim() === "") {
      return res.status(400).json({ error: "label must be a non-empty string" });
    }

    data.label = label.trim();
  }

  // The destination is optional too, but if the client wants to change it,
  // we need to validate the new scene ID before using it.
  if (rawTarget !== undefined) {
    data.toSceneId = parseId(rawTarget);
    if (!data.toSceneId) return res.status(400).json({ error: "toSceneId must be a scene id" });
  }

  // Find the choice we're trying to update.
  // We include fromScene because we need its storyId later to check
  // that the new destination belongs to the same story.
  const choice = await prisma.choice.findUnique({
    where: { id },
    include: { fromScene: true },
  });

  if (!choice) return res.status(404).json({ error: "choice not found" });

  // We only need to check the destination if the request actually changes it.
  if (data.toSceneId) {
    const toScene = await prisma.scene.findUnique({ where: { id: data.toSceneId } });

    if (!toScene) return res.status(400).json({ error: "target scene does not exist" });

    // Same rule as when creating a choice: it must lead to a scene
    // belonging to the same story as its starting scene.
    if (toScene.storyId !== choice.fromScene.storyId) {
      return res.status(400).json({ error: "a choice can only lead to a scene of the same story" });
    }
  }

  // Save the changes. Since data only contains the fields provided
  // by the client, everything else stays exactly as it was.
  const updated = await prisma.choice.update({ where: { id }, data });

  res.json(updated);
});


// Delete an existing choice.
router.delete("/choices/:id", async (req, res) => {

  // Validate the ID before trying to find anything in the database.
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: "invalid choice id" });
  }

  // Check whether the choice exists before attempting to delete it.
  // This lets us return our own 404 response instead of relying
  // on Prisma to throw a P2025 error.
  const existing = await prisma.choice.findUnique({
    where: { id },
  });

  if (!existing) {
    return res.status(404).json({ error: "choice not found" });
  }

  // The choice exists, so we can safely delete it.
  await prisma.choice.delete({ where: { id } });

  // 204 means the deletion worked and there is nothing else to return.
  return res.status(204).end();
});


// We check for the choice first instead of relying on Prisma's P2025 error.
// This makes the not-found case easier to handle directly in this route.
export default router;
