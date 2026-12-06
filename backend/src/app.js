import express from "express";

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

export default app;