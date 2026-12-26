
// Handles story validation, pagination, creation, retrieval, updates,
// publishing, deletion and importing/exporting stories.

import { prisma } from "../db.js";
import { checkGraph } from "./graph.js";
import { readScene } from "./sceneService.js";
import { parseId } from "../utils/ids.js";

// We limit the number of stories returned in one request
// so the frontend doesn't end up loading too much data at once.
const MAX_PER_PAGE = 50;


// Check the story data before sending it to the database.
// partial = true is used when updating a story, because we don't
// necessarily need to send every field again.
export function readStory(body, partial = false) {
  const data = {};
  const { title, summary, startSceneId } = body ?? {};

  // A title is required when creating a story.
  // When updating, we only validate it if a new title was provided.
  if (title !== undefined || !partial) {
    if (typeof title !== "string" || title.trim() === "") {
      return { error: "title is required" };
    }

    // We set a limit to avoid unnecessarily long story titles.
    if (title.length > 200) {
      return { error: "title must be at most 200 characters" };
    }

    data.title = title.trim();
  }

  // The summary is optional, but if it's provided, it must be a string.
  if (summary !== undefined) {
    if (typeof summary !== "string") {
      return { error: "summary must be a string" };
    }

    data.summary = summary.trim();
  }

  // The start scene can either be a valid scene ID or null.
  // Null means the story doesn't have a starting scene assigned yet.
  if (startSceneId !== undefined) {
    if (startSceneId !== null && !parseId(startSceneId)) {
      return { error: "startSceneId must be a scene id or null" };
    }

    data.startSceneId =
      startSceneId === null ? null : parseId(startSceneId);
  }

  // Return only the fields that passed validation.
  return { data };
}


// Get stories with pagination and optional filters.
// This is also where we handle the search and published/draft filter.
export async function getStories({ page = 1, perPage = 10, q, published } = {}) {

  // Make sure the page number is at least 1 and the page size
  // stays within our allowed limit.
  const safePage = Math.max(1, Number(page) || 1);
  const safePerPage = Math.min(
    Math.max(1, Number(perPage) || 10),
    MAX_PER_PAGE
  );

  // We build the filters dynamically, depending on what the frontend sends.
  const where = {};

  // If there's a search term, look for it in story titles.
  if (q?.trim()) {
    where.title = { contains: q.trim() };
  }

  // The published filter is optional.
  // This allows us to retrieve only published stories or only drafts.
  if (published !== undefined) {
    where.published = published;
  }

  // Both queries run at the same time because they don't depend on each other.
  // findMany gets the actual stories, while count tells us how many
  // stories match the filters in total.
  const [items, total] = await Promise.all([
    prisma.story.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (safePage - 1) * safePerPage,
      take: safePerPage,
    }),
    prisma.story.count({ where }),
  ]);

  // We return both the results and pagination information.
  // The frontend can use total to calculate how many pages are available.
  return {
    items,
    total,
    page: safePage,
    perPage: safePerPage,
  };
}


// Create a story using data that has already passed validation.
export async function createStory(data) {
  return prisma.story.create({ data });
}


// Get one story together with all its scenes and outgoing choices.
// This is useful when we need the complete story structure,
// rather than just its basic information.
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


// Import a complete story from exported JSON data.
// We need to validate the entire structure before creating anything,
// otherwise we could end up with a story containing broken references.
export async function importStory(body) {
    const {
      title,
      summary,
      startSceneId,
      scenes,
      choices,
    } = body ?? {};

    // First, validate the basic story information.
    const { data: storyData, error: storyError } = readStory({
      title,
      summary,
    });

    if (storyError) return { error: storyError };

    // An imported story must contain arrays for both scenes and choices.
    if (!Array.isArray(scenes)) {
      return { error: "scenes must be an array" };
    }

    if (!Array.isArray(choices)) {
      return { error: "choices must be an array" };
    }

    // We use a Map to keep track of the imported scenes.
    // The IDs from the JSON file are temporary references;
    // we'll replace them with new database IDs during import.
    const sceneData = new Map();

    for (const scene of scenes) {
      const ref = parseId(scene?.id);

      // Every scene needs a valid ID, and we can't have two scenes
      // using the same ID in the imported file.
      if (!ref || sceneData.has(ref)) {
        return { error: "every scene needs a distinct id" };
      }

      // Reuse the scene validation logic instead of validating
      // the same fields differently in two places.
      const { data, error } = readScene(scene);

      if (error) {
        return { error: `scene ${ref}: ${error}` };
      }

      sceneData.set(ref, data);
    }

    // Now check the choices and make sure both scenes they connect
    // actually exist in the imported file.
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

      // A choice needs two valid scene references.
      // If either scene is missing from the file, the connection
      // wouldn't make sense after importing the story.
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

    // Check that the starting scene also exists in the imported file.
    // A story can have no start scene yet, which is why null is allowed.
    const importedStartId =
      startSceneId == null ? null : parseId(startSceneId);

    if (
      startSceneId != null &&
      (!importedStartId || !sceneData.has(importedStartId))
    ) {
      return { error: "the start scene is not in the file" };
    }

    // Everything has passed validation, so we can start creating records.
    // A transaction makes sure all these operations succeed together.
    // If something fails halfway through, Prisma rolls back the changes
    // instead of leaving us with an incomplete imported story.
    const story = await prisma.$transaction(async (tx) => {

      // Create the main story first, so we have its new database ID.
      const created = await tx.story.create({
        data: storyData,
      });

      // The imported scene IDs won't necessarily match the IDs
      // generated by our database, so we keep a mapping between them.
      const newIds = new Map();

      for (const [ref, data] of sceneData) {
        const scene = await tx.scene.create({
          data: {
            ...data,
            storyId: created.id,
          },
        });

        // Remember which new database ID belongs to each imported scene.
        newIds.set(ref, scene.id);
      }

      // Now that all scenes exist, we can recreate the choices.
      // We use the new IDs instead of the original IDs from the JSON file.
      for (const choice of validatedChoices) {
        await tx.choice.create({
          data: {
            label: choice.label,
            fromSceneId: newIds.get(choice.fromSceneId),
            toSceneId: newIds.get(choice.toSceneId),
          },
        });
      }

      // Finally, assign the new ID of the imported starting scene.
      // This keeps the relationship correct after all IDs have changed.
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


// Update an existing story.
export async function updateStory(id, data) {

  // If we're changing the starting scene, make sure it actually belongs
  // to this story. A story shouldn't start in another story's scene.
  if (data.startSceneId !== undefined && data.startSceneId !== null) {
    const scene = await prisma.scene.findUnique({
      where: { id: data.startSceneId },
    });

    if (!scene || scene.storyId !== id) {
      return { invalidStartScene: true };
    }
  }

  // Check that the story exists before trying to update it.
  const existing = await prisma.story.findUnique({ where: { id } });

  if (!existing) return null;

  return prisma.story.update({ where: { id }, data });
}


// Publish a story after checking that its scene structure is valid.
export async function publishStory(id) {

  // We need the scenes and their outgoing choices to check
  // whether the player can actually navigate through the whole story.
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

  // Collect all choices into one array so we can pass the complete
  // story structure to the graph validation function.
  const choices = story.scenes.flatMap((scene) => scene.choicesOut);

  // We only need the scene ID and title when showing validation errors.
  const short = ({ id, title }) => ({ id, title });

  // checkGraph looks for scenes that cannot be reached from the start
  // and scenes that have no way forward even though they aren't endings.
  const { unreachable, deadEnds } = checkGraph(
    story.startSceneId,
    story.scenes,
    choices
  );

  // A story cannot be published without a starting scene or if its
  // graph contains unreachable scenes or invalid dead ends.
  if (!story.startSceneId || unreachable.length > 0 || deadEnds.length > 0) {
    const details = {
      unreachable: unreachable.map(short),
      deadEnds: deadEnds.map(short),
    };

    // Include this separately so the frontend can explain
    // that the story is missing its starting scene.
    if (!story.startSceneId) details.missingStart = true;

    return { invalid: true, details };
  }

  // If all checks pass, the story is ready to be published.
  return prisma.story.update({
    where: { id },
    data: { published: true },
  });
}


// Delete a story.
export async function deleteStory(id) {

  // Check first so we can handle a missing story without relying
  // on Prisma to throw a record-not-found error.
  const existing = await prisma.story.findUnique({ where: { id } });

  if (!existing) return null;

  await prisma.story.delete({ where: { id } });

  return true;
}


// Export a story into a JSON-friendly structure.
// We include the scenes and choices so the story can be imported again later.
export async function exportStory(id) {
  const story = await getStory(id);

  if (!story) return null;

  return {
    title: story.title,
    summary: story.summary,
    startSceneId: story.startSceneId,

    // Keep only the scene fields needed to reconstruct the story.
    scenes: story.scenes.map(({ id, title, body, isEnding }) => ({
      id,
      title,
      body,
      isEnding,
    })),

    // Choices are stored separately and reference the scenes they connect.
    // flatMap lets us collect all choices from all scenes into one array.
    choices: story.scenes.flatMap((scene) =>
      scene.choicesOut.map(({ label, fromSceneId, toSceneId }) => ({
        label,
        fromSceneId,
        toSceneId,
      }))
    ),
  };
}
