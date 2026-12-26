/*
 * Handles HTTP requests and responses related to scenes.
 *
 * The controller is responsible for validating request parameters,
 * calling the appropriate service function and returning the
 * correct HTTP status code and response.
 *
 * Database operations and scene-related business logic are handled
 * by sceneService.js, not directly in this file.
 */
import {
  readScene,
  getScenes,
  createScene,
  getScene,
  updateScene,
  deleteScene,
} from "../services/sceneService.js";

import { parseId } from "../utils/ids.js";

// GET /api/stories/:storyId/scenes
// Returns all scenes belonging to a specific story.
export async function listScenes(req, res) {
  // Route parameters arrive as strings, so we validate the story ID first.
  const storyId = parseId(req.params.storyId);

  if (!storyId) {
    return res.status(400).json({
      error: "invalid story id",
    });
  }
  // The service returns null when the requested story does not exist.
  const scenes = await getScenes(storyId);

  if (scenes === null) {
    return res.status(404).json({
      error: "story not found",
    });
  }
  // Return the scenes as JSON.
  res.json(scenes);
}
// POST /api/stories/:storyId/scenes
// Creates a new scene inside an existing story.
export async function createSceneController(req, res) {

  const storyId = parseId(req.params.storyId);

  if (!storyId) {
    return res.status(400).json({
      error: "invalid story id",
    });
  }
  // Validate and prepare the scene data before passing it to the service.
  // readScene() also removes unnecessary whitespace from text fields.
  const { data, error } = readScene(req.body);

  if (error) {
    return res.status(400).json({ error });
  }

  const scene = await createScene(storyId, data);
  // The story must exist before a scene can be created inside it.
  if (!scene) {
    return res.status(404).json({
      error: "story not found",
    });
  }
  // 201 means that a new resource was successfully created.
  res.status(201).json(scene);
}
// GET /api/scenes/:id
// Retrieves one scene using its ID.
export async function getSceneController(req, res) {

  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({
      error: "invalid scene id",
    });
  }

  const scene = await getScene(id);

  if (!scene) {
    return res.status(404).json({
      error: "scene not found",
    });
  }

  res.json(scene);
}
// PATCH /api/scenes/:id
// Updates an existing scene without replacing the entire resource.

export async function updateSceneController(req, res) {

  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({
      error: "invalid scene id",
    });
  }
  // The second argument enables partial-update validation.
  // This allows the frontend to update only the fields it needs.
  const { data, error } = readScene(req.body, true);
  if (error) {
    return res.status(400).json({ error });
  }
  const scene = await updateScene(id, data);
  if (!scene) {
    return res.status(404).json({
      error: "scene not found",
    });
  }
  // Return the updated scene so the frontend receives the latest data.
  res.json(scene);
}
// DELETE /api/scenes/:id
// Deletes a scene if it is safe to remove.

export async function deleteSceneController(req, res) {

  const id = parseId(req.params.id);

  if (!id) {
    return res.status(400).json({
      error: "invalid scene id",
    });
  }
  // The service checks whether the scene exists and whether
  // other scenes still contain choices pointing to it.
  const result = await deleteScene(id);
  if (result.notFound) {
    return res.status(404).json({
      error: "scene not found",
    });
  }
  // A scene cannot be deleted while incoming choices still reference it.
  // We return those choices so the frontend can tell the user
  // which connections need to be removed or changed first.
  if (result.conflict) {
    return res.status(409).json({
      error: "this scene cannot be deleted while choices lead to it",
      details: {
        incomingChoices: result.incomingChoices,
      },
    });
  }

  // 204 means deletion succeeded and there is no response body.
  res.status(204).end();
}
