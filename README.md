# Project000 — Interactive Fiction

An interactive fiction application where users can create, edit, publish, and play branching stories.

Stories are represented as directed graphs: scenes are nodes, and choices are directed edges connecting them.

## Features

### Story Editor
- Create, edit, and delete stories.
- Set a story's title, summary, and starting scene.
- Create and edit scenes.
- Mark scenes as ending scenes.
- Add choices between scenes belonging to the same story.
- Export and import stories using JSON.
- Publish stories after graph validation.

### Player
- Start a playthrough of a published story.
- Navigate between scenes using available choices.
- Follow the current playthrough's path.
- Prevent choices that do not belong to the current scene.

### Validation
- Reject choices connecting scenes from different stories.
- Validate player choices against the current scene.
- Reject stories with missing starting scenes, unreachable scenes, or non-ending dead ends.

## Technologies

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, Vanilla JavaScript |
| Navigation | Hash-based routing |
| Backend | Node.js, Express |
| Database | SQLite |
| ORM | Prisma |
| Testing | Node.js built-in test runner |
| Version control | Git and GitHub |

## Requirements

- Node.js
- npm

## Installation and Setup

Clone the repository:

```bash
git clone https://github.com/IB22-08-2006/Project000.git
cd Project000
```

Install dependencies:

```bash
npm install
```

Generate the Prisma client and apply database migrations:

```bash
npm run setup
```

Start the development server:

```bash
npm run dev
```

Open the application:

http://localhost:3000

API health check:

http://localhost:3000/api/health

## Available Commands

| Command | Description |
|---|---|
| `npm install` | Install dependencies |
| `npm run setup` | Generate Prisma client and apply migrations |
| `npm start` | Start the server |
| `npm run dev` | Start the server with automatic restart |
| `npm test` | Run automated tests |

## Project Structure

```text
Project000/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   └── src/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       ├── services/
│       ├── utils/
│       ├── app.js
│       ├── db.js
│       └── server.js
├── frontend/
│   ├── public/
│   │   ├── views/
│   │   └── api.js
│   └── src/
│       ├── js/
│       ├── index.html
│       └── style.css
├── package.json
└── README.md
```

## Design Decisions

- The application has two connected experiences: an Editor for creating branching stories and a Player for reading them.
- The frontend uses Vanilla JavaScript and hash-based navigation.
- The backend uses Express and separates HTTP controllers from service-layer business logic.
- Prisma provides database access and SQLite stores the project data.
- A Story is represented as a directed graph: Scenes are nodes and Choices are directed edges.
- Publishing validates the graph before setting `published = true`.
- Playthrough stores the current Scene so the server validates each move.
- The database schema is defined in `backend/prisma/schema.prisma`; migrations are stored in `backend/prisma/migrations`.

## Testing

Run the automated test suite from the repository root:

```bash
npm test
```

The automated unit tests cover:

- Positive and invalid ID parsing.
- Story input validation.
- Scene input validation.
- Graph reachability.
- Non-ending scenes without outgoing choices.
- Ending scenes without outgoing choices.

The current automated test suite contains 12 tests.

### Manual Acceptance Testing

The following behaviours have also been manually tested against the running application:

- Story creation, retrieval, and editing.
- Scene creation, retrieval, and editing.
- Choice creation.
- Rejection of cross-story choices.
- Rejection of choices not available from the current playthrough scene.
- Successful player navigation.
- Publishing validation for missing start scenes, unreachable scenes, and dead ends.
- Successful publication of a valid story.
- JSON story export and import.
- ID remapping during import.
- Rejection of invalid import data.
- Pagination limits and page boundaries.
- Story title search and publication filtering.
- Frontend navigation through the Story List, Story Editor, Scene Editor, and Player.

These are manual checks, not automated integration tests.

## Who Did What



**Shared work**
- Integration and debugging.
- Testing and validation.
- Documentation and final project preparation.

## Level Reached

The application includes a working story editor, scene editor, player, graph-based publishing validation, JSON import/export, and pagination and filtering.
The automated unit test suite currently passes all 12 tests. Manual API and browser acceptance checks have also been performed.

## Known Issues and Limitations

- Automated integration tests are not yet included in the test suite.
- Docker configuration has not yet been implemented.
- The application currently uses SQLite for data persistence.