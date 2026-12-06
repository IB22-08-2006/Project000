
import { Router } from "express";

import {
  listStories,
  createStoryController,
  importStoryController,
  getStoryController,
  updateStoryController,
  publishStoryController,
  exportStoryController,
  deleteStoryController,
} from "../controllers/storyController.js";

const router = Router();

// GET /api/stories
router.get("/", listStories);

// POST /api/stories
router.post("/", createStoryController);

// POST /api/stories/import
// Keep this before /:id to avoid matching "import" as an ID.
router.post("/import", importStoryController);

// GET /api/stories/:id
router.get("/:id", getStoryController);

// PATCH /api/stories/:id
router.patch("/:id", updateStoryController);

// POST /api/stories/:id/publish
router.post("/:id/publish", publishStoryController);

// GET /api/stories/:id/export
router.get("/:id/export", exportStoryController);

// DELETE /api/stories/:id
router.delete("/:id", deleteStoryController);

export default router;