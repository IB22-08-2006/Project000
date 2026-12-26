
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

// This file handles HTTP requests related to stories.
// It checks the incoming data, calls the appropriate service
// and sends the correct HTTP response back to the client.

// GET /api/stories
// Returns a list of stories.
// We can also search, filter and choose how many stories to display.
export async function listStories(req, res) {
  // Read pagination values from the URL.
  // If the user does not provide them, we use page 1 and 10 stories per page.
  const page = parseId(req.query.page ?? "1");
  const perPage = parseId(req.query.perPage ?? "10");
  // Both values must be positive integers.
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
  // Optional search and publication filters.
  const { q, published } = req.query;
  // The search query must be text.
  if (q !== undefined && typeof q !== "string") {
    return res.status(400).json({
      error: "q must be a string",
    });
  }
  // The published filter only accepts the strings "true" or "false".
  if (
    published !== undefined &&
    published !== "true" &&
    published !== "false"
  ) {
    return res.status(400).json({
      error: "published must be true or false",
    });
  }
  // Convert the published query parameter from a string into a boolean.
  // If no filter was provided, leave it undefined.
  const result = await getStories({
    page,
    perPage,
    q,
    published:
      published === undefined ? undefined : published === "true",
  });

  // Return the stories together with the pagination information.
  res.json(result);
}

// POST /api/stories
// Creates a new story.
export async function createStoryController(req, res) {

  // Validate and prepare the data received from the request body.
  const { data, error } = readStory(req.body);
  // If the data is invalid, stop here and return an error.
  if (error) {
    return res.status(400).json({ error });
  }
  // Save the new story through the service layer.
  const story = await createStory(data);
  // 201 means that a new resource was successfully created.
  res.status(201).json(story);
}


// POST /api/stories/import
// Imports a story from the data sent by the client.
export async function importStoryController(req, res) {

  // The service handles the import and checks whether the data is valid.
  const result = await importStory(req.body);
  // If something goes wrong during the import, return the error.
  if (result.error) {
    return res.status(400).json({
      error: result.error,
    });
  }
  // Return the imported story.
  res.status(201).json(result);
}


// GET /api/stories/:id
// Retrieves one story using its ID.
export async function getStoryController(req, res) {
  // Convert the ID from the URL into a valid positive integer.
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({
      error: "invalid story id",
    });
  }
  // Ask the service to find the story in the database.
  const story = await getStory(id);
  // If the story does not exist, return 404.
  if (!story) {
    return res.status(404).json({
      error: "story not found",
    });
  }

  res.json(story);
}

// PATCH /api/stories/:id
// Updates an existing story.
export async function updateStoryController(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({
      error: "invalid story id",
    });
  }
  // The second argument tells readStory that this is a partial update.
  // This means the client does not have to send every story field.
  const { data, error } = readStory(req.body, true);
  if (error) {
    return res.status(400).json({ error });
  }
  // Update the story using the validated data.
  const story = await updateStory(id, data);
  if (!story) {
    return res.status(404).json({
      error: "story not found",
    });
  }
  // The start scene must belong to the same story.
  // If it does not, the service reports an invalidStartScene result.
  if (story.invalidStartScene) {
    return res.status(400).json({
      error: "the start scene must be a scene of this story",
    });
  }
  res.json(story);
}
// POST /api/stories/:id/publish
// Publishes a story after checking whether its structure is valid.
export async function publishStoryController(req, res) {

  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({
      error: "invalid story id",
    });
  }
  // The service checks the story's publishing requirements.
  const result = await publishStory(id);

  if (!result) {
    return res.status(404).json({
      error: "story not found",
    });
  }
  // A story can exist but still fail the publishing checks.
  // In that case, return the reasons why it cannot be published.
  if (result.invalid) {
    return res.status(409).json({
      error: "this story cannot be published",
      details: result.details,
    });
  }

  // If all checks pass, return the published story.
  res.json(result);
}
// GET /api/stories/:id/export
// Exports a story as a downloadable JSON file.
export async function exportStoryController(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({
      error: "invalid story id",
    });
  }
  const story = await exportStory(id);
  if (!story) {
    return res.status(404).json({
      error: "story not found",
    });
  }
  // Tell the browser to treat the response as a file attachment.
  // The exported story will be named story-ID.json.
  res.attachment(`story-${id}.json`);
  res.json(story);
}
// DELETE /api/stories/:id
// Deletes a story using its ID.
export async function deleteStoryController(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({
      error: "invalid story id",
    });
  }
  // Ask the service to delete the story from the database.
  const deleted = await deleteStory(id);

  if (!deleted) {
    return res.status(404).json({
      error: "story not found",
    });
  }
  // 204 means the operation succeeded and there is no response body.
  res.status(204).end();
}
// Quick overview of the controller functions:
//
// Function                 HTTP method    Purpose
// listStories              GET            List, search, filter and paginate stories
// createStoryController    POST           Create a new story
// importStoryController    POST           Import a story
// getStoryController       GET            Retrieve one story
// updateStoryController    PATCH          Update an existing story
// publishStoryController   POST           Validate and publish a story
// exportStoryController    GET            Export a story as JSON
// deleteStoryController    DELETE         Delete a story
