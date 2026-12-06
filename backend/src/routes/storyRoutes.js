import { Router } from "express";
import { prisma } from "../db.js";
import { parseId } from "../utils/ids.js";
import { checkGraph } from "../services/graph.js";
//import { readScene } from "./scenes.js";

const router = Router();

// Returns { data } or { error }. With partial, missing fields are left out (PATCH).
function readStory(body, partial = false) {
  const data = {};
  const { title, summary, startSceneId } = body ?? {};

  if (title !== undefined || !partial) {
    if (typeof title !== "string" || title.trim() === "") return { error: "title is required" };
    if (title.length > 200) return { error: "title must be at most 200 characters" };
    data.title = title.trim();
  }
  if (summary !== undefined) {
    if (typeof summary !== "string") return { error: "summary must be a string" };
    data.summary = summary.trim();
  }
  if (startSceneId !== undefined) {
    if (startSceneId !== null && !parseId(startSceneId)) {
      return { error: "startSceneId must be a scene id or null" };
    }
    data.startSceneId = startSceneId === null ? null : parseId(startSceneId);
  }
  return { data };
}

const MAX_PER_PAGE = 50;

// Query values are always strings: ?page=2&perPage=10&q=light&published=true
router.get("/", async (req, res) => {
  const { page: rawPage = "1", perPage: rawPerPage = "10", q, published } = req.query;

  const page = parseId(rawPage);
  if (!page) return res.status(400).json({ error: "page must be a positive integer" });
  const asked = parseId(rawPerPage);
  if (!asked) return res.status(400).json({ error: "perPage must be a positive integer" });
  // One caller cannot ask for everything at once
  const perPage = Math.min(asked, MAX_PER_PAGE);

  const where = {};
  if (q !== undefined) {
    if (typeof q !== "string") return res.status(400).json({ error: "q must be a string" });
    if (q.trim()) where.title = { contains: q.trim() };
  }
  if (published !== undefined) {
    if (published !== "true" && published !== "false") {
      return res.status(400).json({ error: "published must be true or false" });
    }
    where.published = published === "true";
  }

  const [items, total] = await Promise.all([
    prisma.story.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    prisma.story.count({ where }),
  ]);
  res.json({ items, total, page, perPage });
});

router.post("/", async (req, res) => {
  const { data, error } = readStory(req.body);
  if (error) return res.status(400).json({ error });

  const story = await prisma.story.create({ data });
  res.status(201).json(story);
});

// Takes the file made by GET /:id/export. Every check runs before the first write,
// and the writes share one transaction, so a bad file never leaves half a story.
router.post("/import", async (req, res) => {
  const { scenes, choices, startSceneId, ...fields } = req.body ?? {};
  const { data: storyData, error } = readStory(fields);
  if (error) return res.status(400).json({ error });
  if (!Array.isArray(scenes) || !Array.isArray(choices)) {
    return res.status(400).json({ error: "scenes and choices must be arrays" });
  }

  const sceneData = new Map();
  for (const scene of scenes) {
    const ref = parseId(scene?.id);
    if (!ref || sceneData.has(ref)) return res.status(400).json({ error: "every scene needs a distinct id" });
    const { data, error } = readScene(scene);
    if (error) return res.status(400).json({ error: `scene ${ref}: ${error}` });
    sceneData.set(ref, data);
  }
  for (const choice of choices) {
    if (typeof choice?.label !== "string" || choice.label.trim() === "") {
      return res.status(400).json({ error: "every choice needs a label" });
    }
    // Rule 1 holds here too: both ends must be scenes of this file
    if (!sceneData.has(choice.fromSceneId) || !sceneData.has(choice.toSceneId)) {
      return res.status(400).json({ error: "a choice links scenes that are not in the file" });
    }
  }
  if (startSceneId != null && !sceneData.has(startSceneId)) {
    return res.status(400).json({ error: "the start scene is not in the file" });
  }

  const story = await prisma.$transaction(async (tx) => {
    const created = await tx.story.create({ data: storyData });
    const newIds = new Map();
    for (const [ref, data] of sceneData) {
      newIds.set(ref, (await tx.scene.create({ data: { ...data, storyId: created.id } })).id);
    }
    for (const choice of choices) {
      await tx.choice.create({
        data: {
          label: choice.label.trim(),
          fromSceneId: newIds.get(choice.fromSceneId),
          toSceneId: newIds.get(choice.toSceneId),
        },
      });
    }
    return tx.story.update({
      where: { id: created.id },
      data: { startSceneId: startSceneId == null ? null : newIds.get(startSceneId) },
    });
  });
  res.status(201).json(story);
});

router.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid story id" });

  const story = await prisma.story.findUnique({
    where: { id },
    include: {
      scenes: { orderBy: { id: "asc" }, include: { choicesOut: { orderBy: { id: "asc" } } } },
    },
  });
  if (!story) return res.status(404).json({ error: "story not found" });
  res.json(story);
});

router.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid story id" });

  const { data, error } = readStory(req.body, true);
  if (error) return res.status(400).json({ error });

  // The foreign key accepts any scene, so we check it belongs to this story
  if (data.startSceneId) {
    const existing = await prisma.story.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "story not found" });
    const scene = await prisma.scene.findUnique({ where: { id: data.startSceneId } });
    if (!scene || scene.storyId !== id) {
      return res.status(400).json({ error: "the start scene must be a scene of this story" });
    }
  }

  const story = await prisma.story.update({ where: { id }, data });
  res.json(story);
});

// Rule 3: the graph must hold together before the story goes public
router.post("/:id/publish", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid story id" });

  const story = await prisma.story.findUnique({
    where: { id },
    include: { scenes: { orderBy: { id: "asc" }, include: { choicesOut: true } } },
  });
  if (!story) return res.status(404).json({ error: "story not found" });

  const choices = story.scenes.flatMap((scene) => scene.choicesOut);
  const { unreachable, deadEnds } = checkGraph(story.startSceneId, story.scenes, choices);
  const short = ({ id, title }) => ({ id, title });

  if (!story.startSceneId || unreachable.length > 0 || deadEnds.length > 0) {
    const details = { unreachable: unreachable.map(short), deadEnds: deadEnds.map(short) };
    if (!story.startSceneId) details.missingStart = true;
    return res.status(409).json({ error: "this story cannot be published", details });
  }

  const published = await prisma.story.update({ where: { id }, data: { published: true } });
  res.json(published);
});

// The scene ids in the file are only references between scenes and choices:
// an import gives every scene a new id
router.get("/:id/export", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid story id" });

  const story = await prisma.story.findUnique({
    where: { id },
    include: { scenes: { orderBy: { id: "asc" }, include: { choicesOut: { orderBy: { id: "asc" } } } } },
  });
  if (!story) return res.status(404).json({ error: "story not found" });

  res.attachment(`story-${id}.json`);
  res.json({
    title: story.title,
    summary: story.summary,
    startSceneId: story.startSceneId,
    scenes: story.scenes.map(({ id, title, body, isEnding }) => ({ id, title, body, isEnding })),
    choices: story.scenes.flatMap((scene) =>
      scene.choicesOut.map(({ label, fromSceneId, toSceneId }) => ({ label, fromSceneId, toSceneId })),
    ),
  });
});

router.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "invalid story id" });

  await prisma.story.delete({ where: { id } });
  res.status(204).end();
});

export default router;
