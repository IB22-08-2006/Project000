//Validates data and communicates with Prisma
import { prisma } from "../db.js";

// Validate scene data before saving it
export function readScene(body, partial = false) {
  const data = {};
  const { title, body: text, isEnding } = body ?? {};

  if (title !== undefined || !partial) {
    if (typeof title !== "string" || title.trim() === "") {
      return { error: "title is required" };
    }

    if (title.length > 200) {
      return { error: "title must be at most 200 characters" };
    }

    data.title = title.trim();
  }

  if (text !== undefined) {
    if (typeof text !== "string") {
      return { error: "body must be a string" };
    }

    data.body = text;
  }

  if (isEnding !== undefined) {
    if (typeof isEnding !== "boolean") {
      return { error: "isEnding must be a boolean" };
    }

    data.isEnding = isEnding;
  }

  return { data };
}

// Get all scenes belonging to a story
export async function getScenes(storyId) {
  const story = await prisma.story.findUnique({
    where: { id: storyId },
  });

  if (!story) return null;

  return prisma.scene.findMany({
    where: { storyId },
    orderBy: { id: "asc" },
  });
}

// Create a scene
export async function createScene(storyId, data) {
  const story = await prisma.story.findUnique({
    where: { id: storyId },
  });

  if (!story) return null;

  return prisma.scene.create({
    data: { ...data, storyId },
  });
}

// Get one scene
export async function getScene(id) {
  return prisma.scene.findUnique({
    where: { id },
    include: {
      choicesOut: { orderBy: { id: "asc" } },
    },
  });
}

// Update a scene
export async function updateScene(id, data) {
  const existing = await prisma.scene.findUnique({
    where: { id },
  });

  if (!existing) return null;

  return prisma.scene.update({
    where: { id },
    data,
  });
}

// Delete a scene, unless other scenes link to it
export async function deleteScene(id) {
  const existing = await prisma.scene.findUnique({
    where: { id },
  });

  if (!existing) return { notFound: true };

  const incoming = await prisma.choice.findMany({
    where: {
      toSceneId: id,
      NOT: { fromSceneId: id },
    },
    include: { fromScene: true },
    orderBy: { id: "asc" },
  });

  if (incoming.length > 0) {
    return {
      conflict: true,
      incomingChoices: incoming.map((choice) => ({
        id: choice.id,
        label: choice.label,
        fromScene: {
          id: choice.fromScene.id,
          title: choice.fromScene.title,
        },
      })),
    };
  }

  await prisma.scene.delete({ where: { id } });

  return { deleted: true };
}
