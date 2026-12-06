//Handles HTTP requests and responses
import {
    readScene,
    getScenes,
    createScene,
    getScene,
    updateScene,
    deleteScene,
  } from "../services/sceneService.js";
  import { parseId } from "../utils/ids.js";
  
  // GET all scenes belonging to a story
  export async function listScenes(req, res) {
    const storyId = parseId(req.params.storyId);
    if (!storyId) return res.status(400).json({ error: "invalid story id" });
  
    const scenes = await getScenes(storyId);
  
    if (scenes === null) {
      return res.status(404).json({ error: "story not found" });
    }
  
    res.json(scenes);
  }
  
  // POST create a scene
  export async function createSceneController(req, res) {
    const storyId = parseId(req.params.storyId);
    if (!storyId) 
        return res.status(400).json({ error: "invalid story id" });
  
    const { data, error } = readScene(req.body);
  
    if (error) {
      return res.status(400).json({ error });
    }
  
    const scene = await createScene(storyId, data);
  
    if (!scene) {
      return res.status(404).json({ error: "story not found" });
    }
  
    res.status(201).json(scene);
  }
  
  // GET one scene
  export async function getSceneController(req, res) {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "invalid scene id" });

    const scene = await getScene(id);
  
    if (!scene) {
      return res.status(404).json({ error: "scene not found" });
    }
  
    res.json(scene);
  }
  
  // PATCH update a scene
  export async function updateSceneController(req, res) {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "invalid scene id" });

    const { data, error } = readScene(req.body, true);
  
    if (error) {
      return res.status(400).json({ error });
    }
  
    const scene = await updateScene(id, data);
  
    if (!scene) {
      return res.status(404).json({ error: "scene not found" });
    }
  
    res.json(scene);
  }
  
  // DELETE a scene
  export async function deleteSceneController(req, res) {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: "invalid scene id" });

    const result = await deleteScene(id);
  
    if (result.notFound) {
      return res.status(404).json({ error: "scene not found" });
    }
  
    if (result.conflict) {
      return res.status(409).json({
        error: "this scene cannot be deleted while choices lead to it",
        details: {
          incomingChoices: result.incomingChoices,
        },
      });
    }
  
    res.status(204).end();
  }

