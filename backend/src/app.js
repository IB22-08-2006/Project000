import express from "express";

import storyRoutes from "./routes/storyRoutes.js";
import sceneRoutes from "./routes/sceneRoutes.js";
import choiceRoutes from "./routes/choiceRoutes.js";
import playRoutes from "./routes/playRoutes.js";
import {
  notFoundHandler,
  errorHandler,
} from "./middleware/errorHandler.js";
 

const app = express();

// Parse incoming JSON request bodies
app.use(express.json());

// Health-check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Interactive Fiction API is running",
  });
});

// API routes
app.use("/api/stories", storyRoutes);
app.use("/api", sceneRoutes);
app.use("/api", choiceRoutes);
app.use("/api/plays", playRoutes);

// Serve the frontend
app.use(express.static("frontend/src"));
app.use(express.static("frontend/public"));
app.use(notFoundHandler);
app.use(errorHandler);


export default app;
