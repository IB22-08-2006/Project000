# Afterhours — Interactive Fiction

Afterhours is a full-stack web application for creating, publishing and playing branching interactive stories. Writers build stories from scenes and choices; readers play published stories and choose how the narrative continues.

## What the application can do

### Create and edit stories

- Create, view, update and delete stories.
- Add a summary and choose the starting scene.
- Create, edit and delete scenes.
- Mark scenes as endings.
- Add choices between scenes in the same story.
- Search, filter and paginate the story list.
- Import and export story data as JSON.

### Publish and play

- Validate the story graph before publication.
- Start a playthrough of a published story.
- Display the current scene and its available choices.
- Validate each move on the server so a player cannot follow a choice from another scene.

## How it is organised

The project uses a small layered architecture:

```text
Browser (HTML / CSS / Vanilla JavaScript)
              |
          HTTP / JSON
              |
       Express API routes
              |
     Controllers (Story / Scene)
              |
     Services (validation / rules)
              |
        Prisma ORM
              |
          SQLite DB
```

Choice and playthrough operations are currently implemented directly in their Express route modules.

### Main folders

```text
backend/
  prisma/                 Prisma schema and SQL migrations
  src/
    controllers/          HTTP handling for stories and scenes
    middleware/           API 404 and error handling
    routes/               Story, scene, choice and playthrough endpoints
    services/             Story, scene and graph logic
    utils/                Shared ID parsing
  tests/
    unit/                 Validation, ID and graph tests
    integration/          Story API tests

frontend/
  public/
    api.js                Shared fetch wrapper
    views/                Story list, story editor, scene editor and player
  src/
    index.html            Main HTML page
    js/main.js            Hash-based screen routing
    style.css             Application styling

.github/workflows/        GitHub Actions checks
Dockerfile                Container image definition
docker-compose.yml        Local Docker setup
prisma.config.mjs         Prisma 7 configuration
```

## Technology

| Area       | Technology                           |
| ---------- | ------------------------------------ |
| Frontend   | HTML, CSS, Vanilla JavaScript        |
| Navigation | Hash-based routing                   |
| Backend    | Node.js, Express 5                   |
| Database   | SQLite                               |
| ORM        | Prisma 7 with better-sqlite3 adapter |
| Tests      | Node.js built-in test runner         |
| CI         | GitHub Actions                       |
| Containers | Docker and Docker Compose            |

## Requirements

- Node.js 22 (recommended; CI uses Node 22)
- npm

## Run locally

```bash
git clone https://github.com/IB22-08-2006/Project000.git
cd Project000
npm install
npm run setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`npm run setup` generates Prisma Client and applies the existing database migrations. The default SQLite database path is configured in `prisma.config.mjs` and `backend/src/db.js`. Set `DATABASE_URL` if you need to use another database file.

## Run with Docker

```bash
docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000).

To stop the containers:

```bash
docker compose down
```

## Useful commands

| Command                     | What it does                                   |
| --------------------------- | ---------------------------------------------- |
| `npm install`               | Installs project dependencies                  |
| `npm run setup`             | Generates Prisma Client and applies migrations |
| `npm run dev`               | Starts the server with Node watch mode         |
| `npm start`                 | Starts the server                              |
| `npm test`                  | Runs the automated test suite                  |
| `docker compose up --build` | Builds and starts the Docker application       |

## How the story rules work

A story is modelled as a directed graph:

- A **scene** is a node.
- A **choice** is a directed connection from one scene to another.
- The **start scene** is the entry point of the graph.

Before a story can be published:

1. It must have a starting scene.
2. Every scene must be reachable from the starting scene by following choices.
3. Every non-ending scene must have at least one outgoing choice.
4. Ending scenes may have no outgoing choices.

Two additional rules are enforced by the API:

- A choice can only connect scenes belonging to the same story.
- A playthrough can only follow a choice that leaves its current scene.

## API overview

The API is mounted under `/api`.

| Area                | Example endpoints                                                 | Purpose                      |
| ------------------- | ----------------------------------------------------------------- | ---------------------------- |
| Stories             | `GET /api/stories`, `POST /api/stories`, `PATCH /api/stories/:id` | Manage stories               |
| Story import/export | `POST /api/stories/import`, `GET /api/stories/:id/export`         | Transfer story data as JSON  |
| Publishing          | `POST /api/stories/:id/publish`                                   | Validate and publish a story |
| Scenes              | `/api/stories/:storyId/scenes`, `/api/scenes/:id`                 | Manage scenes                |
| Choices             | `/api/scenes/:id/choices`, `/api/choices/:id`                     | Manage story paths           |
| Playthroughs        | `/api/plays`, `/api/plays/:id`, `/api/plays/:id/choices`          | Play a published story       |

## Tests

Run:

```bash
npm test
```

The uploaded project source contains **15 automated tests**:

- **ID parsing (2):** accepts positive integer IDs and rejects invalid values.
- **Input validation (5):** story and scene title/body/ending input checks.
- **Graph validation (5):** valid graph, unreachable scene, non-ending dead end, missing start and ending scene behaviour.
- **Story API integration (3):** creates a story, rejects an empty title and retrieves a story.

The integration tests use a separate SQLite test database. The automated integration suite currently focuses on Story endpoints; the cross-story choice rule and playthrough-move rule are implemented but are not covered by dedicated integration tests in this test file.

## Continuous integration

The GitHub Actions workflow at `.github/workflows/ci-cd.yml` runs when code is pushed to the configured branches or a pull request targets `main` or `develop`. It installs dependencies, generates Prisma Client and runs `npm test`.

## Project contributions

The project was developed collaboratively, with responsibilities divided across backend infrastructure, frontend development, application functionality, testing and deployment.

Busra Iusein:

- Developed the frontend interfaces, including the story list, story editor, scene editor and player.
- Implemented and updated story and scene functionality.
- Worked on choice and playthrough routes and graph validation.
- Contributed to unit tests, Docker configuration, GitHub Actions CI and project documentation.

Fadl Annan:

- Set up the Node.js project and Express backend foundation.
- Configured Prisma and the SQLite database.
- Worked on database initialization, migrations and connection verification.
- Implemented Story API integration tests covering story creation, input validation and story retrieval.

Shared work:

- Integrated frontend and backend functionality.
- Tested the application and resolved integration issues.
- Reviewed changes and prepared the final project documentation.

## Current scope and limitations

- The application uses SQLite and does not currently include user authentication.
- Story and Scene operations use controller/service separation. Choice and Playthrough operations currently live in their route modules.
- The CI workflow runs the automated test suite but does not build the Docker image.
