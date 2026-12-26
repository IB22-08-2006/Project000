import app from "./app.js";

// Use the port provided by the environment, or 3000 when running locally.
const PORT = process.env.PORT || 3000;

// Start the Express server and wait for incoming requests.
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
