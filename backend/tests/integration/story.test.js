import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

const databasePath = "backend/tests/integration/test.db";

// Use a separate database for testing
process.env.DATABASE_URL = `file:./${databasePath}`;

let app;
let prisma;
let server;
let baseUrl;

// Prepare the test environment
before(async () => {
  // Remove an old test database if it exists
  rmSync(databasePath, { force: true });

  // Apply database migrations
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
  });

  // Import the application AFTER setting DATABASE_URL
  ({ default: app } = await import("../../src/app.js"));
  ({ prisma } = await import("../../src/db.js"));

  // Start Express on an available port
  server = app.listen(0);

  await new Promise((resolve) => {
    server.once("listening", resolve);
  });

  const address = server.address();
  baseUrl = `http://localhost:${address.port}`;
});

// Close the test server and database
after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  if (prisma) {
    await prisma.$disconnect();
  }

  rmSync(databasePath, { force: true });
});

// Test 1: Create a story successfully
test("POST /api/stories creates a story", async () => {
  const response = await fetch(`${baseUrl}/api/stories`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: "Integration Test Story",
      summary: "A story created during testing",
    }),
  });

  const story = await response.json();

  assert.equal(response.status, 201);
  assert.equal(story.title, "Integration Test Story");
  assert.ok(story.id);
});

// Test 2: Reject a story with an empty title
test("POST /api/stories rejects an empty title", async () => {
  const response = await fetch(`${baseUrl}/api/stories`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: "",
    }),
  });

  const result = await response.json();

  assert.equal(response.status, 400);
  assert.equal(result.error, "title is required");
});

// Test 3: Retrieve the created story
test("GET /api/stories/:id retrieves a story", async () => {
  const story = await prisma.story.findFirst({
    where: {
      title: "Integration Test Story",
    },
  });

  const response = await fetch(
    `${baseUrl}/api/stories/${story.id}`
  );

  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.title, "Integration Test Story");
});