
//Story validation. | Pagination and filtering. | Story creation and retrieval.
//Story updates and deletion. | Graph-based publishing. | JSON export.

import { prisma } from "../db.js";
import { checkGraph } from "./graph.js";
import { readScene } from "./sceneService.js";
import { parseId } from "../utils/ids.js";

const MAX_PER_PAGE = 50;

// Validate story data
export function readStory(body, partial = false) {
  const data = {};
  const { title, summary, startSceneId } = body ?? {};

  if (title !== undefined || !partial) {
    if (typeof title !== "string" || title.trim() === "") {
      return { error: "title is required" };
    }

    if (title.length > 200) {
      return { error: "title must be at most 200 characters" };
    }

    data.title = title.trim();
  }

  if (summary !== undefined) {
    if (typeof summary !== "string") {
      return { error: "summary must be a string" };
    }

    data.summary = summary.trim();
  }

  if (startSceneId !== undefined) {
    if (startSceneId !== null && !parseId(startSceneId)) {
      return { error: "startSceneId must be a scene id or null" };
    }

    data.startSceneId =
      startSceneId === null ? null : parseId(startSceneId);
  }

  return { data };
}

// Get stories with pagination and filters, 2nd version doesn't make results dissapear
export async function getStories({ page = 1, perPage = 10, q, published } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safePerPage = Math.min(
    Math.max(1, Number(perPage) || 10),
    MAX_PER_PAGE
  );
 
  const where = {};
 
  if (q?.trim()) {
    where.title = { contains: q.trim() };
  }
 
  if (published !== undefined) {
    where.published = published;
  }
 
  const [items, total] = await Promise.all([
    prisma.story.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (safePage - 1) * safePerPage,
      take: safePerPage,
    }),
    prisma.story.count({ where }),
  ]);
 
  return {
    items,
    total,
    page: safePage,
    perPage: safePerPage,
  };
}


// Create a story
export async function createStory(data) {
  return prisma.story.create({ data });
}

// Get one story with its scenes and choices
export async function getStory(id) {
  return prisma.story.findUnique({
    where: { id },
    include: {
      scenes: {
        orderBy: { id: "asc" },
        include: {
          choicesOut: { orderBy: { id: "asc" } },
        },
      },
    },
  });
}


// Import a complete story from exported JSON data
export async function importStory(body) {
    const {
      title,
      summary,
      startSceneId,
      scenes,
      choices,
    } = body ?? {};
  
    // Validate the story fields
    const { data: storyData, error: storyError } = readStory({
      title,
      summary,
    });
  
    if (storyError) return { error: storyError };
  
    // Validate the imported collections
    if (!Array.isArray(scenes)) {
      return { error: "scenes must be an array" };
    }
  
    if (!Array.isArray(choices)) {
      return { error: "choices must be an array" };
    }
  
    // Validate scenes and keep their original IDs as references
    const sceneData = new Map();
  
    for (const scene of scenes) {
      const ref = parseId(scene?.id);
  
      if (!ref || sceneData.has(ref)) {
        return { error: "every scene needs a distinct id" };
      }
  
      const { data, error } = readScene(scene);
  
      if (error) {
        return { error: `scene ${ref}: ${error}` };
      }
  
      sceneData.set(ref, data);
    }
  
    // Validate every choice and its two scene references
    const validatedChoices = [];
  
    for (const choice of choices) {
      if (
        typeof choice?.label !== "string" ||
        choice.label.trim() === ""
      ) {
        return { error: "every choice needs a label" };
      }
  
      const fromSceneId = parseId(choice.fromSceneId);
      const toSceneId = parseId(choice.toSceneId);
  
      if (
        !fromSceneId ||
        !toSceneId ||
        !sceneData.has(fromSceneId) ||
        !sceneData.has(toSceneId)
      ) {
        return {
          error: "a choice links scenes that are not in the file",
        };
      }
  
      validatedChoices.push({
        label: choice.label.trim(),
        fromSceneId,
        toSceneId,
      });
    }
  
    // Validate the start scene reference
    const importedStartId =
      startSceneId == null ? null : parseId(startSceneId);
  
    if (
      startSceneId != null &&
      (!importedStartId || !sceneData.has(importedStartId))
    ) {
      return { error: "the start scene is not in the file" };
    }
  
    // Create everything atomically and remap imported IDs
    const story = await prisma.$transaction(async (tx) => {
      const created = await tx.story.create({
        data: storyData,
      });
  
      const newIds = new Map();
  
      for (const [ref, data] of sceneData) {
        const scene = await tx.scene.create({
          data: {
            ...data,
            storyId: created.id,
          },
        });
  
        newIds.set(ref, scene.id);
      }
  
      for (const choice of validatedChoices) {
        await tx.choice.create({
          data: {
            label: choice.label,
            fromSceneId: newIds.get(choice.fromSceneId),
            toSceneId: newIds.get(choice.toSceneId),
          },
        });
      }
  
      return tx.story.update({
        where: { id: created.id },
        data: {
          startSceneId:
            importedStartId === null
              ? null
              : newIds.get(importedStartId),
        },
      });
    });
  
    return story;
  }  

// Update a story
export async function updateStory(id, data) {
  if (data.startSceneId !== undefined && data.startSceneId !== null) {
    const scene = await prisma.scene.findUnique({
      where: { id: data.startSceneId },
    });

    if (!scene || scene.storyId !== id) {
      return { invalidStartScene: true };
    }
  }

  const existing = await prisma.story.findUnique({ where: { id } });

  if (!existing) return null;

  return prisma.story.update({ where: { id }, data });
}

// Publish a story after graph validation
export async function publishStory(id) {
  const story = await prisma.story.findUnique({
    where: { id },
    include: {
      scenes: {
        orderBy: { id: "asc" },
        include: { choicesOut: true },
      },
    },
  });

  if (!story) return null;

  const choices = story.scenes.flatMap((scene) => scene.choicesOut);

  const { unreachable, deadEnds } = checkGraph(
    story.startSceneId,
    story.scenes,
    choices
  );

  const short = ({ id, title }) => ({ id, title });

  if (!story.startSceneId || unreachable.length > 0 || deadEnds.length > 0) {
    const details = {
      unreachable: unreachable.map(short),
      deadEnds: deadEnds.map(short),
    };

    if (!story.startSceneId) details.missingStart = true;

    return { invalid: true, details };
  }

  return prisma.story.update({
    where: { id },
    data: { published: true },
  });
}

// Delete a story
export async function deleteStory(id) {
  const existing = await prisma.story.findUnique({ where: { id } });

  if (!existing) return null;

  await prisma.story.delete({ where: { id } });

  return true;
}

// Export a story as JSON data
export async function exportStory(id) {
  const story = await getStory(id);

  if (!story) return null;

  return {
    title: story.title,
    summary: story.summary,
    startSceneId: story.startSceneId,
    scenes: story.scenes.map(({ id, title, body, isEnding }) => ({
      id,
      title,
      body,
      isEnding,
    })),
    choices: story.scenes.flatMap((scene) =>
      scene.choicesOut.map(({ label, fromSceneId, toSceneId }) => ({
        label,
        fromSceneId,
        toSceneId,
      }))
    ),
  };
}
