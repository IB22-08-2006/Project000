
import { parseId } from "../utils/ids.js";

import {
  readStory,
  getStories,
  createStory,
  getStory,
  updateStory,
  importStory,
  publishStory,
  exportStory,
  deleteStory,
} from "../services/storyService.js";

// GET /api/stories
export async function listStories(req, res) {
  const page = parseId(req.query.page ?? "1");
  const perPage = parseId(req.query.perPage ?? "10");

  if (!page) {
    return res.status(400).json({
      error: "page must be a positive integer",
    });
  }

  if (!perPage) {
    return res.status(400).json({
      error: "perPage must be a positive integer",
    });
  }

  const { q, published } = req.query;

  if (q !== undefined && typeof q !== "string") {
    return res.status(400).json({ error: "q must be a string" });
  }

  if (
    published !== undefined &&
    published !== "true" &&
    published !== "false"
  ) {
    return res.status(400).json({
      error: "published must be true or false",
    });
  }

  const result = await getStories({
    page,
    perPage,
    q,
    published:
      published === undefined ? undefined : published === "true",
  });

  res.json(result);
}

// POST /api/stories
export async function createStoryController(req, res) {
  const { data, error } = readStory(req.body);

  if (error) {
    return res.status(400).json({ error });
  }

  const story = await createStory(data);

  res.status(201).json(story);
}

// POST /api/stories/import
export async function importStoryController(req, res) {
    const result = await importStory(req.body);
  
    if (result.error) {
      return res.status(400).json({
        error: result.error,
      });
    }
  
    res.status(201).json(result);
  }

// GET /api/stories/:id
export async function getStoryController(req, res) {
  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({ error: "invalid story id" });
  }

  const story = await getStory(id);

  if (!story) {
    return res.status(404).json({ error: "story not found" });
  }

  res.json(story);
}

// PATCH /api/stories/:id
export async function updateStoryController(req, res) {
  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({ error: "invalid story id" });
  }

  const { data, error } = readStory(req.body, true);

  if (error) {
    return res.status(400).json({ error });
  }

  const story = await updateStory(id, data);

  if (!story) {
    return res.status(404).json({ error: "story not found" });
  }

  if (story.invalidStartScene) {
    return res.status(400).json({
      error: "the start scene must be a scene of this story",
    });
  }

  res.json(story);
}

// POST /api/stories/:id/publish
export async function publishStoryController(req, res) {
  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({ error: "invalid story id" });
  }

  const result = await publishStory(id);

  if (!result) {
    return res.status(404).json({ error: "story not found" });
  }

  if (result.invalid) {
    return res.status(409).json({
      error: "this story cannot be published",
      details: result.details,
    });
  }

  res.json(result);
}

// GET /api/stories/:id/export
export async function exportStoryController(req, res) {
  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({ error: "invalid story id" });
  }

  const story = await exportStory(id);

  if (!story) {
    return res.status(404).json({ error: "story not found" });
  }

  res.attachment(`story-${id}.json`);
  res.json(story);
}

// DELETE /api/stories/:id
export async function deleteStoryController(req, res) {
  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({ error: "invalid story id" });
  }

  const deleted = await deleteStory(id);

  if (!deleted) {
    return res.status(404).json({ error: "story not found" });
  }

  res.status(204).end();
}


//Function          	    HTTP        method	Purpose
//listStories	            GET	        List, filter and paginate
//createStoryController	    POST	    Create a story
//getStoryController	    GET	        Retrieve one story
//updateStoryController	    PATCH	    Update a story
//publishStoryController	POST	    Publish after graph validation
//exportStoryController	    GET	        Export a story
//deleteStoryController 	DELETE	    Delete a story