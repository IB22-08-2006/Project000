
import express from "express";

import storyRoutes from "./routes/storyRoutes.js";
import sceneRoutes from "./routes/sceneRoutes.js";
import choiceRoutes from "./routes/choiceRoutes.js";
import playRoutes from "./routes/playRoutes.js";
import {
  notFoundHandler,
  errorHandler,
} from "./middleware/errorHandler.js";

// Create the Express application. All our routes and middleware
// will be registered here.
const app = express();

// Parse incoming JSON request bodies so we can access the data
// sent by the frontend through req.body.
app.use(express.json());

// A simple endpoint to check whether the API is running.
// Useful for testing the server without having to make a full request.
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "Interactive Fiction API is running",
  });
});

// Register the routes and their base URLs.
// Each route file handles a different part of the application:
// stories, scenes, choices and player sessions.
app.use("/api/stories", storyRoutes);
app.use("/api", sceneRoutes);
app.use("/api", choiceRoutes);
app.use("/api/plays", playRoutes);

// Serve the frontend files so Express can also deliver the website.
// We check both folders for static files such as HTML, CSS and JavaScript.
app.use(express.static("frontend/src"));
app.use(express.static("frontend/public"));
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
