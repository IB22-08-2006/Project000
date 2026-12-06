
import { Router } from "express";

import {
  listScenes,
  createSceneController,
  getSceneController,
  updateSceneController,
  deleteSceneController,
} from "../controllers/sceneController.js";

const router = Router();

// List and create scenes belonging to a story
router.get("/stories/:storyId/scenes", listScenes);
router.post("/stories/:storyId/scenes", createSceneController);

// Read, update and delete individual scenes
router.get("/scenes/:id", getSceneController);
router.patch("/scenes/:id", updateSceneController);
router.delete("/scenes/:id", deleteSceneController);

export default router;
